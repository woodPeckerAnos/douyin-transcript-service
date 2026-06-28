# douyin-transcript-service — 数据库

## 概览

| 项 | 值 |
| :--- | :--- |
| 数据库名 | `douyin_transcript` |
| SSOT | [`migrations/`](../migrations/) |
| 连接（容器内） | `postgres://dev:changeme@postgres:5432/douyin_transcript` |
| 文件回退 | 未配置 `DATABASE_URL` 时仍可使用 JSON 文件存储（见 `TRANSCRIPT_STORAGE_DIR`） |

## ER 关系

```text
transcript_batches (1) ──< transcripts (N)
        id                    batch_id (ON DELETE SET NULL)
                              video_id PRIMARY KEY
```

## 表说明

### `transcript_batches`

批量 ASR 任务的批次记录；`task_dir` 兼容历史文件落盘目录结构。

### `transcripts`

单视频文案与 ASR 结果，逻辑模型见 [`src/services/transcript-storage/types.ts`](../src/services/transcript-storage/types.ts) 中 `TranscriptRecord`（库内列名为 snake_case）。

**去重：** 配置 `TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED=true` 时按 `video_id` 跳过已识别记录。

## JSONB 字段

| 列 | 文档 |
| :--- | :--- |
| `tags` | `string[]` |
| `asr` | [`Projects/schemas/db/douyin-transcript/transcript-asr.schema.json`](../../schemas/db/douyin-transcript/transcript-asr.schema.json) |

## 迁移历史

| 文件 | 说明 |
| :--- | :--- |
| `001_init.sql` | 初始表与索引 |
| `002_schema_comments.sql` | PostgreSQL COMMENT ON |

## 本地调试

```bash
docker exec -it postgres psql -U dev -d douyin_transcript -c '\dt'
docker exec -it postgres psql -U dev -d douyin_transcript -c "SELECT video_id, title, recognized_at FROM transcripts ORDER BY recognized_at DESC LIMIT 5;"
```
