#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT/backend"
FRONTEND_DIR="$ROOT/frontend"
PID_FILE="$ROOT/.dev-pids.json"
BACKEND_PYTHON="$BACKEND_DIR/.venv/bin/python"

if [[ ! -x "$BACKEND_PYTHON" ]]; then
  echo "Backend virtual environment not found. Create it first:"
  echo "  cd backend"
  echo "  python3 -m venv .venv"
  echo "  source .venv/bin/activate"
  echo "  pip install -r requirements.txt"
  exit 1
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "Frontend dependencies not found. Install them first:"
  echo "  cd frontend"
  echo "  npm install"
  exit 1
fi

echo "Starting Roblox Asset Extractor..."

(
  cd "$BACKEND_DIR"
  "$BACKEND_PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
) &
BACKEND_PID=$!

(
  cd "$FRONTEND_DIR"
  npm run dev
) &
FRONTEND_PID=$!

cat > "$PID_FILE" <<EOF
{
  "backend": $BACKEND_PID,
  "frontend": $FRONTEND_PID
}
EOF

echo "Backend:  http://127.0.0.1:8000"
echo "Frontend: http://127.0.0.1:5173"
echo "Process ids saved to .dev-pids.json"
echo "Stop both servers with: ./stop-dev.sh"
echo "Logs are streaming in this terminal. Press Ctrl+C, then run ./stop-dev.sh if needed."

wait
