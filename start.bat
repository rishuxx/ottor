@echo off
setlocal
cd /d "%~dp0"
title OTTER AI - Fresh Launcher

echo ===================================================
echo   OTTER AI - Fresh Start (Redis + Backend + UI)
echo ===================================================
echo.

:: 1. Check Python
where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python is not found in your PATH.
    echo Please install Python 3.10+ from https://www.python.org/
    pause
    exit /b 1
)

:: 2. Check Node / npm
where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js / npm is not found in your PATH.
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

:: 3. Ensure .env exists
if not exist ".env" (
    if exist ".env.example" (
        echo [.env] Creating .env from .env.example...
        copy ".env.example" ".env" >nul
    )
)

:: 4. Ensure .venv exists
if not exist ".venv\Scripts\python.exe" (
    echo [.venv] Creating Python virtual environment...
    python -m venv .venv
    if errorlevel 1 (
        echo [ERROR] Failed to create .venv.
        pause
        exit /b 1
    )
    echo [.venv] Installing backend requirements...
    .venv\Scripts\python.exe -m pip install --upgrade pip --quiet
    .venv\Scripts\pip.exe install -r requirements.txt --quiet
)

:: 5. Ensure Node dependencies exist
if not exist "node_modules" (
    echo [frontend] Installing root dependencies...
    call npm install
)
if not exist "frontend\node_modules" (
    echo [frontend] Installing frontend dependencies...
    call npm --prefix frontend install
)

:: 6. Fresh Start: stop any old processes on ports 8000, 5173, 6379
echo [0/3] Clearing any previous server instances for a fresh start...
powershell -NoProfile -ExecutionPolicy Bypass -Command "foreach ($p in 8000,5173,6379) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } }" >nul 2>nul
ping -n 2 127.0.0.1 >nul

:: 7. Start Redis (if installed)
where redis-server >nul 2>nul
if not errorlevel 1 (
    echo [1/3] Starting Redis Cache Server on 127.0.0.1:6379...
    start "OTTER - Redis" /min redis-server
    ping -n 2 127.0.0.1 >nul
) else (
    echo [1/3] redis-server not found in PATH; continuing without local Redis.
)

:: 8. Start FastAPI Backend
echo [2/3] Starting FastAPI Backend on http://127.0.0.1:8000...
start "OTTER - Backend" cmd /k ".venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"

:: 9. Start React Frontend
echo [3/3] Starting React Frontend on http://localhost:5173...
start "OTTER - Frontend" cmd /k "npm run dev"

echo.
echo Waiting for Backend (8000) and Frontend (5173) to become ready...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(25); while ((Get-Date) -lt $deadline) { $b = $false; $f = $false; try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 8000); $c.Close(); $b = $true } catch {}; try { $c = New-Object System.Net.Sockets.TcpClient('localhost', 5173); $c.Close(); $f = $true } catch {}; if ($b -and $f) { break }; Start-Sleep -Milliseconds 500 }"

echo.
echo ===================================================
echo   All services are live (Fresh Start)!
echo   - Frontend App:  http://localhost:5173
echo   - Monitoring:    http://localhost:5173/monitoring
echo   - Backend API:   http://127.0.0.1:8000/docs
echo   - Redis Cache:   127.0.0.1:6379
echo ===================================================
echo.
echo Opening Otter in your browser...
start "" "http://localhost:5173"
echo.
echo Tip: Run stop.bat anytime to close all servers cleanly.
echo.
if "%~1"=="--no-pause" exit /b 0
pause
