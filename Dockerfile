# build context 为 Projects/（上级目录），以包含 file:../job-queue 与 file:../log 依赖
# 本地构建: npm run docker:build  或  docker compose build

FROM node:22-bookworm-slim AS builder

ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY
ENV HTTP_PROXY=${HTTP_PROXY} HTTPS_PROXY=${HTTPS_PROXY} NO_PROXY=${NO_PROXY}

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY job-queue/node/package*.json job-queue/node/
COPY job-queue/node/dist job-queue/node/dist
RUN cd job-queue/node && npm ci --omit=dev

COPY log/node/package*.json log/node/
COPY log/node/dist log/node/dist
RUN cd log/node && npm ci --omit=dev

WORKDIR /app/douyin-transcript-service

COPY douyin-transcript-service/package*.json ./
RUN npm ci

COPY douyin-transcript-service/tsconfig.json ./
COPY douyin-transcript-service/src ./src
COPY douyin-transcript-service/migrations ./migrations
RUN npm run build

FROM node:22-bookworm-slim AS production

ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY
ENV HTTP_PROXY=${HTTP_PROXY} HTTPS_PROXY=${HTTPS_PROXY} NO_PROXY=${NO_PROXY}

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY job-queue/node/package*.json job-queue/node/
COPY job-queue/node/dist job-queue/node/dist
RUN cd job-queue/node && npm ci --omit=dev

COPY log/node/package*.json log/node/
COPY log/node/dist log/node/dist
RUN cd log/node && npm ci --omit=dev

WORKDIR /app/douyin-transcript-service

COPY douyin-transcript-service/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/douyin-transcript-service/dist ./dist
COPY --from=builder /app/douyin-transcript-service/migrations ./migrations

ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "dist/index.js"]
