#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$ROOT/.dev-pids.json"

if [[ ! -f "$PID_FILE" ]]; then
  echo "No .dev-pids.json file found. Nothing to stop."
  exit 0
fi

BACKEND_PID="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("backend", ""))' "$PID_FILE")"
FRONTEND_PID="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("frontend", ""))' "$PID_FILE")"

for PID in "$BACKEND_PID" "$FRONTEND_PID"; do
  if [[ -n "$PID" ]] && kill -0 "$PID" 2>/dev/null; then
    kill "$PID"
    echo "Stopped process $PID"
  fi
done

rm -f "$PID_FILE"
echo "Local dev servers stopped."
