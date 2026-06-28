#!/usr/bin/env bash
# 在项目根目录执行，自动检查 .env 后调用 docker compose（env_file 注入容器）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  echo "错误: 未找到 $ROOT/.env"
  echo "请先执行: cp .env.example .env  并填入阿里云等配置"
  exit 1
fi

exec docker compose "$@"
