#!/usr/bin/env bash
set -euo pipefail
port="${PREVIEW_URL##*:}"
bun run build
bun run db:migrate
bun run preview --host 127.0.0.1 --port "$port" --strictPort &
preview=$!
trap 'kill "$preview" 2>/dev/null || true' EXIT
until curl --fail --silent "$PREVIEW_URL" > /dev/null; do
  kill -0 "$preview"
  sleep 0.1
done
status=0
bun run test:pwa || status=1
bun run perf || status=1
exit "$status"
