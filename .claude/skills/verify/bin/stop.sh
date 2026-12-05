#!/bin/sh
# Stop the server serve.sh started on [port]. Kills only that pid; leaves .verify-out/runs/ (evidence) alone.
set -u
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
PORT=${1:-8082}
PIDF="$ROOT/.verify-out/server-$PORT.pid"
[ -f "$PIDF" ] || { echo "no pid file for $PORT; nothing to stop"; exit 0; }
pid=$(cat "$PIDF")
kill "$pid" 2>/dev/null && echo "stopped pid $pid" || echo "pid $pid already gone"
rm -f "$PIDF"
