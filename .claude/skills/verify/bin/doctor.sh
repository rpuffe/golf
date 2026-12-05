#!/bin/sh
# Read-only: is the verification server on [port] ours, healthy, and serving this checkout's web/?
set -u
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
PORT=${1:-8082}
PIDF="$ROOT/.verify-out/server-$PORT.pid"
ok=1
if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then echo "ok   process $(cat "$PIDF") alive"; else echo "FAIL no live server from serve.sh on $PORT"; ok=0; fi
owner=$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1)
if [ -n "$owner" ] && [ -f "$PIDF" ] && [ "$owner" = "$(cat "$PIDF")" ]; then echo "ok   port $PORT owned by our pid"; else echo "FAIL port $PORT owner is '${owner:-nobody}', not our pid"; ok=0; fi
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORT/healthz")" = 200 ] && echo "ok   /healthz 200" || { echo "FAIL /healthz"; ok=0; }
# WEB_DIR=web serves from disk: the served page must match this checkout's web/index.html
if curl -s "http://localhost:$PORT/" | cmp -s - "$ROOT/web/index.html"; then echo "ok   / serves this checkout's web/index.html"; else echo "FAIL / differs from $ROOT/web/index.html (stale or someone else's server)"; ok=0; fi
[ $ok = 1 ] && echo "doctor: healthy" || { echo "doctor: NOT healthy; stop.sh $PORT && serve.sh $PORT"; exit 1; }
