#!/usr/bin/env bash
# 构建镜像前编译 monorepo 本地依赖，再 docker compose build
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROJECTS="$(cd "$ROOT/.." && pwd)"

build_local_pkg() {
  local dir="$1"
  echo "==> building $dir"
  (cd "$dir" && npm ci && npm run build)
}

build_local_pkg "$PROJECTS/job-queue/node"
build_local_pkg "$PROJECTS/log/node"

cd "$ROOT"
exec docker compose build "$@"
