# syntax=docker/dockerfile:1
# =============================================================================
# douyin-transcript-service — 抖音分享链接批量文案提取
#
# 依赖 job-queue、projects-log 通过 GitHub 私有仓库安装（见 package.json）。
# 构建需 BuildKit + SSH：DOCKER_BUILDKIT=1 docker compose build
# 构建上下文：douyin-transcript-service/ 目录本身。
# =============================================================================

FROM node:22-bookworm-slim AS build

ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY
ENV HTTP_PROXY=${HTTP_PROXY} HTTPS_PROXY=${HTTPS_PROXY} NO_PROXY=${NO_PROXY}

RUN apt-get update \
  && apt-get install -y --no-install-recommends git openssh-client \
  && mkdir -p -m 0700 /root/.ssh \
  && ssh-keyscan -t rsa,ecdsa,ed25519 github.com >> /root/.ssh/known_hosts \
  && git config --global url."git@github.com:".insteadOf "https://github.com/" \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN --mount=type=ssh npm ci

COPY tsconfig.json ./
COPY src ./src
COPY migrations ./migrations
RUN npm run build

# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS production

ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY
ENV HTTP_PROXY=${HTTP_PROXY} HTTPS_PROXY=${HTTPS_PROXY} NO_PROXY=${NO_PROXY}

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/migrations ./migrations

EXPOSE 3000

CMD ["node", "dist/index.js"]
