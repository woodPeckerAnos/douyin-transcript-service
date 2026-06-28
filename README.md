# 抖音分享链接批量文案提取服务

基于 Node.js + Koa，批量接收抖音分享链接，依次完成：

**解析链接 → 下载视频 → FFmpeg 提取音频 → 上传 OSS → 阿里云录音文件识别 → 输出文本**

链接解析逻辑参考 [n8n-nodes-douyin-transcript](https://github.com/yl2014/n8n-nodes-douyin-transcript)（MIT）。

## 前置条件

1. **Node.js** >= 18
2. **FFmpeg** 已安装：`brew install ffmpeg`
3. 开通 [阿里云智能语音交互](https://help.aliyun.com/zh/isi/)，创建项目并获取 `NLS_APP_KEY`
4. 开通 **OSS** 桶（音频需通过 HTTP URL 供 ISI 访问；建议与 ISI 同地域）
5. RAM 用户 **AccessKey**，具备 OSS 写入与 ISI 调用权限

## 安装

```bash
cd ~/Projects/douyin-transcript-service
cp .env.example .env
# 编辑 .env 填入阿里云凭证与 OSS 配置
npm install
```

## 启动

```bash
# 开发模式（热重载）
npm run dev

# 生产构建
npm run build
npm start
```

## Docker

镜像**不会**包含 `.env`（见 `.dockerignore`），启动时由 Compose 自动注入项目根目录的 `.env`。

```bash
cp .env.example .env
# 编辑 .env 填入阿里云凭证与 OSS 配置

# 构建（依赖从 GitHub 安装，需本机 SSH agent 已加载 GitHub 密钥）
npm run docker:build

# 仅 API
npm run docker:up
# 或: ./scripts/docker-up.sh up -d

# API + Redis + Worker（异步队列）
./scripts/docker-up.sh --profile queue up -d

# 附加 PostgreSQL
./scripts/docker-up.sh --profile db up -d

# 单容器（不用 compose）
./scripts/docker-build.sh
./scripts/docker-run.sh
```

健康检查：`curl http://localhost:3000/health`

## API

### 健康检查

```bash
curl http://localhost:3000/health
```

### 批量提取文案

```bash
curl -X POST http://localhost:3000/api/transcribe/batch \
  -H "Content-Type: application/json" \
  -d '{
    "links": [
      "https://v.douyin.com/xxxxx/",
      "6.44 复制打开抖音，看看【xxx】 https://v.douyin.com/yyyyy/"
    ],
    "options": {
      "delayMs": 1000
    }
  }'
```

**响应示例：**

```json
{
  "total": 2,
  "success": 1,
  "failed": 1,
  "results": [
    {
      "index": 0,
      "input": "https://v.douyin.com/xxxxx/",
      "videoId": "7600361826030865707",
      "title": "视频描述",
      "text": "识别出的完整文案……",
      "status": "success"
    },
    {
      "index": 1,
      "input": "…",
      "status": "failed",
      "error": "无法从URL中提取有效视频ID"
    }
  ]
}
```

- 链接按顺序依次处理，单条失败不影响后续
- `delayMs` 控制每条之间的间隔，降低反爬风险

## 环境变量

| 变量 | 说明 |
|------|------|
| `ASR_PROVIDER` | ASR 后端：`aliyun` / `volcano` / `local` |
| `STORAGE_PROVIDER` | 对象存储后端：`aliyun-oss` / `volcano-tos` / `custom` |
| `ALIYUN_AK_ID` | 阿里云 AccessKey ID（aliyun / aliyun-oss 必填） |
| `ALIYUN_AK_SECRET` | 阿里云 AccessKey Secret |
| `NLS_APP_KEY` | 智能语音交互项目 AppKey |
| `NLS_ENDPOINT` | ISI 录音文件识别端点（默认上海） |
| `OSS_REGION` | OSS 地域，如 `oss-cn-shanghai` |
| `OSS_BUCKET` | OSS 桶名 |
| `OSS_PREFIX` | 临时音频对象前缀 |
| `PORT` | 服务端口，默认 `3000` |
| `TEMP_DIR` | 本地临时目录 |
| `REQUEST_DELAY_MS` | 批量处理间隔（毫秒） |

## ASR 提供商架构

ASR 逻辑位于 `src/services/asr/`，通过统一接口抽象，便于切换或扩展：

```
src/services/asr/
├── types.ts              # AsrProvider、AsrTranscribeRequest/Response
├── index.ts              # 注册表、getAsrProvider()、transcribe()
└── providers/
    ├── aliyun.ts         # 阿里云录音文件识别（默认）
    ├── volcano.ts        # 火山引擎（骨架，待对接正式 API）
    └── local.ts          # 本地模型 HTTP 服务
```

通过环境变量 `ASR_PROVIDER` 选择后端：

| 值 | 说明 | 必填配置 |
|----|------|----------|
| `aliyun` | 阿里云 ISI 录音文件识别 | `ALIYUN_*`、`NLS_APP_KEY`、存储提供商 |
| `volcano` | 火山引擎语音识别 | `VOLCANO_ASR_*`、存储提供商 |
| `local` | 本地 HTTP 服务 | `LOCAL_ASR_ENDPOINT`（无需存储） |

查看已注册提供商：

```bash
curl http://localhost:3000/api/asr/providers
```

### 扩展新提供商

1. 在 `providers/` 下新建文件，实现 `AsrProvider` 接口
2. 在 `index.ts` 的 `providers` 注册表中添加
3. 在 `config.ts` 中补充环境变量校验

### 本地 ASR 服务约定

`POST LOCAL_ASR_ENDPOINT`，JSON  body：

```json
{ "file_path": "/path/to/audio.wav", "language": "zh-CN" }
```

响应：

```json
{
  "text": "完整文案",
  "segments": [{ "text": "...", "begin_time_ms": 0, "end_time_ms": 1200 }]
}
```

## 存储提供商架构

云端 ASR 需要把音频暴露为公网 HTTP URL。存储逻辑位于 `src/services/storage/`：

```
src/services/storage/
├── types.ts              # StorageProvider、UploadRequest/Response
├── index.ts              # 注册表、uploadFile()、deleteFile()
└── providers/
    ├── aliyun-oss.ts     # 阿里云 OSS（默认）
    ├── volcano-tos.ts    # 火山引擎 TOS（骨架）
    └── custom.ts         # 自定义 HTTP 上传服务
```

通过 `STORAGE_PROVIDER` 选择（仅 `ASR_PROVIDER=aliyun|volcano` 时需要）：

| 值 | 说明 | 必填配置 |
|----|------|----------|
| `aliyun-oss` | 阿里云 OSS | `OSS_*`、`ALIYUN_AK_*` |
| `volcano-tos` | 火山引擎 TOS | `VOLCANO_TOS_*` |
| `custom` | 自建上传接口 | `CUSTOM_STORAGE_UPLOAD_ENDPOINT` |

```bash
curl http://localhost:3000/api/storage/providers
```

## 项目结构

```
src/
├── index.ts              # Koa 入口
├── config.ts             # 环境变量校验
├── routes/transcribe.ts  # REST 路由
├── services/
│   ├── douyin.ts         # 链接解析与视频下载
│   ├── asr/              # ASR 抽象层与多提供商实现
│   │   ├── types.ts
│   │   ├── index.ts
│   │   └── providers/
│   ├── storage/          # 对象存储抽象层
│   │   ├── types.ts
│   │   ├── index.ts
│   │   └── providers/
│   ├── audio.ts          # FFmpeg 音频提取
│   └── batch-processor.ts
└── utils/
    ├── link.ts
    └── temp.ts
```

## 测试

单元测试覆盖整体流程（链接解析 → 下载 → 音频 → ASR → 批量/API），全部使用 mock，**无需真实阿里云凭证**。

```bash
npm test          # 运行一次
npm run test:watch  # 监听模式
```

测试目录：

```
test/
├── config.test.ts                 # 环境变量校验
├── utils/link.test.ts             # 分享文案 URL 提取
├── services/
│   ├── douyin.test.ts             # 抖音链接解析（mock axios）
│   ├── batch-processor.test.ts    # 完整流水线 + 批量容错
│   └── storage/
│       └── registry.test.ts       # 存储提供商注册
│   └── asr/
│       ├── types.test.ts          # ASR 响应抽象
│       └── registry.test.ts       # 提供商注册 + local 调用
└── routes/transcribe.test.ts      # HTTP 路由
```

## License

MIT
