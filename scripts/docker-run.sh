#!/usr/bin/env bash
# 单容器启动（不依赖 compose），仍从项目 .env 注入环境变量
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ENV_FILE="${ENV_FILE:-$ROOT/.env}"
IMAGE="${IMAGE:-douyin-transcript-service:latest}"
PORT="${PORT:-3000}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "错误: 未找到 $ENV_FILE"
  echo "请先执行: cp .env.example .env  并填入配置"
  exit 1
fi

# shellcheck disable=SC1090
set -a
source "$ENV_FILE"
set +a

PORT="${PORT:-3000}"

exec docker run --rm -it \
  --env-file "$ENV_FILE" \
  -e NODE_ENV=production \
  -p "${PORT}:${PORT}" \
  "$@" \
  "$IMAGE"
