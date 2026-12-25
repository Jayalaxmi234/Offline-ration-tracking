@echo off
title Anna Bhagya - Offline Rural Ration Tracker Launcher
echo ========================================================
echo   🌾 Anna Bhagya - Karnataka Rural Ration Tracker
echo ========================================================
echo.

if exist "%LOCALAPPDATA%\nodejs" (
    set "PATH=%LOCALAPPDATA%\nodejs;%PATH%"
)

set "BASE=%~dp0"
if "%BASE:~-1%"=="\" set "BASE=%BASE:~0,-1%"

if exist "%BASE%\FS06-Offline_rural_ration_tracker-main\backend" (
    set "PROJ_DIR=%BASE%\FS06-Offline_rural_ration_tracker-main"
) else (
    set "PROJ_DIR=%BASE%"
)

echo [1/3] Starting Backend Server (Port 5000)...
start "Ration Tracker - Backend (Port 5000)" /D "%PROJ_DIR%\backend" cmd /k "node server.js"

ping -n 3 127.0.0.1 >nul

echo [2/3] Starting State Admin Portal (Port 5173)...
start "Ration Tracker - Admin Portal (Port 5173)" /D "%PROJ_DIR%\admin-panel" cmd /k "npm run dev"

ping -n 2 127.0.0.1 >nul

echo [3/3] Starting Distributor POS App (Port 5174)...
start "Ration Tracker - Distributor POS (Port 5174)" /D "%PROJ_DIR%\distributor-app" cmd /k "npm run dev"

ping -n 3 127.0.0.1 >nul

echo.
echo ========================================================
echo   🎉 All 3 services launched successfully!
echo   - Portal Hub:      http://localhost:5000
echo   - Admin Panel:     http://localhost:5173
echo   - Distributor POS: http://localhost:5174
echo.
echo   Opening main portal in your browser...
echo ========================================================

start http://localhost:5000

