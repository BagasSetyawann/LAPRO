# Script menjalankan Backend API + Frontend React Vite SPA LAPRO secara bersamaan di Windows
$ErrorActionPreference = "Stop"

$env:PATH = "C:\Program Files\nodejs;$env:PATH"
$env:NO_PROXY = "127.0.0.1,localhost"
$env:no_proxy = "127.0.0.1,localhost"

$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $rootDir "backend"
$frontendDir = Join-Path $rootDir "frontend"

Write-Host "=== Memulai Backend API LAPRO (http://localhost:3000) ===" -ForegroundColor Cyan
$backendProc = Start-Process -FilePath "powershell" `
  -ArgumentList "-NoExit", "-Command", "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; Set-Location '$backendDir'; .\node_modules\.bin\tsx.cmd watch src\server.ts" `
  -PassThru

Write-Host "=== Memulai Dashboard Admin React (http://localhost:5173) ===" -ForegroundColor Green
$frontendProc = Start-Process -FilePath "powershell" `
  -ArgumentList "-NoExit", "-Command", "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; Set-Location '$frontendDir'; .\node_modules\.bin\vite.cmd --host 127.0.0.1 --port 5173" `
  -PassThru

Write-Host ""
Write-Host "LAPRO berjalan di:"
Write-Host "  - Dashboard Admin : http://localhost:5173/login"
Write-Host "  - Halaman Publik  : http://localhost:5173/landing.html"
Write-Host "  - Health API      : http://localhost:3000/api/v1/health"
Write-Host ""
Write-Host "PID Backend: $($backendProc.Id) | PID Frontend: $($frontendProc.Id)"
