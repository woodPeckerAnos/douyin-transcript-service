#!/usr/bin/env bash
# Docker 构建（job-queue、projects-log 从 GitHub 安装，需 BuildKit + SSH agent）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export DOCKER_BUILDKIT=1
exec docker compose build "$@"
