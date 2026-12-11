#!/usr/bin/env bash
set -euo pipefail
port="${PREVIEW_URL##*:}"
compiled_since="$(mktemp)"
bun run build &
build=$!
bun run db:migrate &
migrate=$!
status=0
wait "$build" || status=1
wait "$migrate" || status=1
if [[ "$status" != 0 ]]; then exit "$status"; fi
if [[ -n "${PORTFOLIO_COMPILER_CACHE:-}" && -d "$PORTFOLIO_COMPILER_CACHE" ]]; then
  find "$PORTFOLIO_COMPILER_CACHE" -type f ! -newer "$compiled_since" -delete
fi
rm -f "$compiled_since"
bun run preview --host 127.0.0.1 --port "$port" --strictPort &
preview=$!
trap 'kill "$preview" 2>/dev/null || true' EXIT
until curl --fail --silent "$PREVIEW_URL" > /dev/null; do
  kill -0 "$preview"
  sleep 0.1
done
status=0
if [[ "${1:-}" == "--smoke" ]]; then
  bun run test:pwa &
  pwa=$!
  bun run perf "$@" || status=1
  wait "$pwa" || status=1
else
  bun run test:pwa || status=1
  bun run perf "$@" || status=1
fi
exit "$status"
