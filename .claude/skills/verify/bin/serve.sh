#!/bin/sh
# Start a private golf server for verification. Usage: serve.sh [port]  (default 8082)
# 8080 is make preflight's container, 8081 is the browser pane's dev server.
set -eu
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
PORT=${1:-8082}
OUT="$ROOT/.verify-out"
mkdir -p "$OUT/bin"
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "port $PORT is already taken (lsof -nP -iTCP:$PORT); pick another: serve.sh 8083" >&2; exit 1
fi
(cd "$ROOT" && go build -o "$OUT/bin/golf-verify" .)
cd "$ROOT"
WEB_DIR=web PORT="$PORT" nohup "$OUT/bin/golf-verify" >"$OUT/server-$PORT.log" 2>&1 &
echo $! >"$OUT/server-$PORT.pid"
i=0
until curl -fsS "http://localhost:$PORT/healthz" >/dev/null 2>&1; do
  i=$((i + 1)); [ $i -gt 60 ] && { echo "no /healthz after 30s; see $OUT/server-$PORT.log" >&2; exit 1; }
  sleep 0.5
done
echo "ready: http://localhost:$PORT/ (pid $(cat "$OUT/server-$PORT.pid"), log $OUT/server-$PORT.log)"
