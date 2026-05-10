$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"
$backendPython = Join-Path $backendDir ".venv\Scripts\python.exe"
$pidFile = Join-Path $root ".dev-pids.json"

if (-not (Test-Path $backendPython)) {
    Write-Host "Backend virtual environment not found. Create it first:" -ForegroundColor Yellow
    Write-Host "  cd backend"
    Write-Host "  python -m venv .venv"
    Write-Host "  .\.venv\Scripts\python.exe -m pip install -r requirements.txt"
    exit 1
}

if (-not (Test-Path (Join-Path $frontendDir "node_modules"))) {
    Write-Host "Frontend dependencies not found. Install them first:" -ForegroundColor Yellow
    Write-Host "  cd frontend"
    Write-Host "  npm install"
    exit 1
}

$shell = if ($PSHOME) {
    Join-Path $PSHOME "pwsh.exe"
} else {
    "powershell.exe"
}

if (-not (Test-Path $shell)) {
    $shell = "powershell.exe"
}

$backendCommand = "Set-Location '$backendDir'; & '$backendPython' -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
$frontendCommand = "Set-Location '$frontendDir'; npm run dev"

Write-Host "Starting Roblox Asset Extractor..." -ForegroundColor Cyan

$backend = Start-Process `
    -FilePath $shell `
    -ArgumentList "-NoExit", "-Command", $backendCommand `
    -PassThru

$frontend = Start-Process `
    -FilePath $shell `
    -ArgumentList "-NoExit", "-Command", $frontendCommand `
    -PassThru

@{
    backend = $backend.Id
    frontend = $frontend.Id
} | ConvertTo-Json | Set-Content -Path $pidFile -Encoding UTF8

Write-Host "Backend:  http://127.0.0.1:8000"
Write-Host "Frontend: http://127.0.0.1:5173"
Write-Host "Process ids saved to .dev-pids.json"
Write-Host "Stop both servers with: .\stop-dev.ps1"
