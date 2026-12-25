Write-Host "========================================================" -ForegroundColor Yellow
Write-Host "  🌾 Anna Bhagya - Karnataka Rural Ration Tracker" -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor Yellow

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (Test-Path "$scriptDir\backend") {
    $baseDir = "$scriptDir"
} elseif (Test-Path "$scriptDir\FS06-Offline_rural_ration_tracker-main\backend") {
    $baseDir = "$scriptDir\FS06-Offline_rural_ration_tracker-main"
} else {
    $baseDir = $scriptDir
}

Write-Host "[1/3] Starting Backend Server (Port 5000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$baseDir\backend'; node server.js"

Start-Sleep -Seconds 2

Write-Host "[2/3] Starting State Admin Portal (Port 5173)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$baseDir\admin-panel'; npm run dev"

Start-Sleep -Seconds 2

Write-Host "[3/3] Starting Distributor POS App (Port 5174)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$baseDir\distributor-app'; npm run dev"

Start-Sleep -Seconds 2

Write-Host "`nAll 3 services launched successfully!" -ForegroundColor Green
Write-Host "  - Portal Hub:      http://localhost:5000" -ForegroundColor White
Write-Host "  - Admin Panel:     http://localhost:5173" -ForegroundColor White
Write-Host "  - Distributor POS: http://localhost:5174" -ForegroundColor White
Write-Host "`nOpening main portal in your browser..." -ForegroundColor Yellow

Start-Process "http://localhost:5000"
