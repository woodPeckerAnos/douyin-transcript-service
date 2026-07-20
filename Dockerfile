# syntax=docker/dockerfile:1
# =============================================================================
# douyin-transcript-service — 抖音分享链接批量文案提取
#
# 依赖 job-queue、projects-log 通过 GitHub 私有仓库安装（见 package.json）。
# 构建需 BuildKit + SSH：DOCKER_BUILDKIT=1 docker compose build
# 构建上下文：douyin-transcript-service/ 目录本身。
#
# 代理策略：
#   - BuildKit / Docker Desktop 会自动把 HTTP_PROXY 注入 RUN（即便 Dockerfile 未写 ENV）
#   - apt 必须显式清空代理，并换国内源，否则经 Clash 易 502
#   - npm ci 再显式带上代理拉 GitHub 私有依赖
# =============================================================================

FROM node:22-bookworm-slim AS build

ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY

# 清空 BuildKit 注入的代理 + 换国内 Debian 源
RUN set -eux; \
  export http_proxy= https_proxy= HTTP_PROXY= HTTPS_PROXY= ALL_PROXY= all_proxy=; \
  if [ -f /etc/apt/sources.list.d/debian.sources ]; then \
    sed -i 's|http://deb.debian.org|http://mirrors.aliyun.com|g; s|https://deb.debian.org|https://mirrors.aliyun.com|g' \
      /etc/apt/sources.list.d/debian.sources; \
  fi; \
  if [ -f /etc/apt/sources.list ]; then \
    sed -i 's|http://deb.debian.org|http://mirrors.aliyun.com|g; s|https://deb.debian.org|https://mirrors.aliyun.com|g' \
      /etc/apt/sources.list; \
  fi; \
  apt-get update; \
  apt-get install -y --no-install-recommends git openssh-client; \
  mkdir -p -m 0700 /root/.ssh; \
  ssh-keyscan -t rsa,ecdsa,ed25519 github.com >> /root/.ssh/known_hosts; \
  git config --global url."git@github.com:".insteadOf "https://github.com/"; \
  rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
# npm 走代理（GitHub 私有包）；SSH 挂载见 compose build.ssh
RUN --mount=type=ssh \
  HTTP_PROXY=${HTTP_PROXY} HTTPS_PROXY=${HTTPS_PROXY} NO_PROXY=${NO_PROXY} \
  npm ci

COPY tsconfig.json ./
COPY src ./src
COPY migrations ./migrations
RUN npm run build

# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS production

RUN set -eux; \
  export http_proxy= https_proxy= HTTP_PROXY= HTTPS_PROXY= ALL_PROXY= all_proxy=; \
  if [ -f /etc/apt/sources.list.d/debian.sources ]; then \
    sed -i 's|http://deb.debian.org|http://mirrors.aliyun.com|g; s|https://deb.debian.org|https://mirrors.aliyun.com|g' \
      /etc/apt/sources.list.d/debian.sources; \
  fi; \
  if [ -f /etc/apt/sources.list ]; then \
    sed -i 's|http://deb.debian.org|http://mirrors.aliyun.com|g; s|https://deb.debian.org|https://mirrors.aliyun.com|g' \
      /etc/apt/sources.list; \
  fi; \
  apt-get update; \
  apt-get install -y --no-install-recommends ffmpeg; \
  rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/migrations ./migrations

EXPOSE 3000

CMD ["node", "dist/index.js"]
