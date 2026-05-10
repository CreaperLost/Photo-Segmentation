$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$pidFile = Join-Path $root ".dev-pids.json"

if (-not (Test-Path $pidFile)) {
    Write-Host "No .dev-pids.json file found. Nothing to stop." -ForegroundColor Yellow
    exit 0
}

$pids = Get-Content -Path $pidFile | ConvertFrom-Json

foreach ($id in @($pids.backend, $pids.frontend)) {
    if (-not $id) {
        continue
    }

    $process = Get-Process -Id $id -ErrorAction SilentlyContinue
    if ($process) {
        Stop-Process -Id $id -Force
        Write-Host "Stopped process $id"
    }
}

Remove-Item -Path $pidFile -Force
Write-Host "Local dev servers stopped." -ForegroundColor Cyan
