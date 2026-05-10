# Roblox Asset Extractor

Roblox Asset Extractor is a local desktop-style web app for turning image sheets into Roblox-ready GUI assets. It pairs a FastAPI backend with a React/Vite frontend so you can upload an image, draw or auto-detect asset boxes, preview OCR overlays, and export cropped PNG files with a manifest.

## Features

- Upload PNG, JPG, and WebP image sheets.
- Create, load, save, and reopen project JSON files.
- Draw, select, move, resize, delete, rename, enable, and disable asset boxes.
- Use OpenCV-based auto-detection to find candidate asset regions.
- Use optional EasyOCR text detection and canvas overlays.
- Export enabled boxes as PNG crops with `manifest.json`.
- Choose local project files and export folders from the app.

## Prerequisites

Install these before running the app:

- Python 3.10 or newer
- Node.js 20 or newer
- npm
- Git Bash, WSL, Terminal, or another POSIX shell for the macOS/Linux scripts
- PowerShell 7 or Windows PowerShell for the Windows scripts

The backend uses a Python virtual environment in `backend/.venv`. The frontend uses npm dependencies in `frontend/node_modules`.

## First-Time Setup

From the project root, install backend dependencies:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

On macOS or Linux, use:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Install frontend dependencies:

```bash
cd frontend
npm install
```

## Run The App

### Windows

From the project root:

```powershell
.\run-dev.ps1
```

### macOS And Linux

From the project root:

```bash
./run-dev.sh
```

If the script is not executable yet, run:

```bash
chmod +x run-dev.sh stop-dev.sh
```

The app starts two local servers:

```text
Backend:  http://127.0.0.1:8000
Frontend: http://127.0.0.1:5173
```

Open the frontend URL in your browser:

```text
http://127.0.0.1:5173
```

## Stop The App

### Windows

```powershell
.\stop-dev.ps1
```

### macOS And Linux

```bash
./stop-dev.sh
```

The run scripts save process IDs in `.dev-pids.json`. The stop scripts read that file, stop the backend and frontend processes, then remove the PID file.

## How To Use

1. Open `http://127.0.0.1:5173`.
2. Confirm the backend status shows connected.
3. Use `Choose Image` to upload a PNG, JPG, or WebP image sheet.
4. Draw boxes around assets directly on the canvas, or use `Auto Detect` to generate candidate boxes.
5. Select boxes to move, resize, rename, enable, or disable them.
6. Use OCR detection when you want to inspect text-like regions.
7. Save the project whenever you want to preserve the current boxes.
8. Use `Export PNGs` to crop enabled boxes into standalone Roblox-ready PNG files.

Uploads are stored under `backend/uploads/`. Project JSON files are stored under `backend/projects/`. Exports are written under `backend/exports/{project_id}/` unless you choose another output folder in the app.

## Manual Development Commands

Start the backend only:

```bash
cd backend
source .venv/bin/activate
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

On Windows, activate the virtual environment with:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Start the frontend only:

```bash
cd frontend
npm run dev
```

Build the frontend:

```bash
cd frontend
npm run build
```

## API Endpoints

```text
GET  /health
POST /images/upload
GET  /images/{image_id}
POST /projects
GET  /projects/{project_id}
PUT  /projects/{project_id}
POST /projects/{project_id}/export
POST /projects/{project_id}/detect/basic
POST /projects/{project_id}/ocr
POST /projects/pick
POST /folders/pick-output
```
