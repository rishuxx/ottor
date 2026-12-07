@echo off
setlocal enabledelayedexpansion
title TripMate AI - Launcher

echo ===================================================
echo Starting TripMate AI (FastAPI Backend + React Frontend)
echo ===================================================
echo.

:: 1. Check Python
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python is not found in your PATH.
    echo Please install Python 3.10+ from https://www.python.org/
    echo Make sure to check "Add Python to PATH" during installation.
    echo.
    pause
    exit /b 1
)

:: 2. Check Node / npm
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js / npm is not found in your PATH.
    echo Please install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: 3. Check .env configuration
if not exist ".env" (
    if exist ".env.example" (
        echo [.env] Creating .env from .env.example...
        copy ".env.example" ".env" >nul
    )
)

:: 4. Check & create Python virtual environment if missing
if not exist ".venv\Scripts\activate.bat" (
    echo [.venv] Initializing Python virtual environment (.venv)...
    python -m venv .venv
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to create .venv virtual environment.
        pause
        exit /b 1
    )
    echo [.venv] Installing backend requirements (this may take a couple minutes on first run)...
    call .venv\Scripts\activate.bat
    python -m pip install --upgrade pip --quiet
    pip install -r requirements.txt --quiet
    echo [.venv] Backend dependencies installed successfully!
)

:: 5. Check & install Node dependencies if missing
if not exist "node_modules" (
    echo [frontend] Installing root dependencies...
    call npm install
)
if not exist "frontend\node_modules" (
    echo [frontend] Installing frontend dependencies...
    call npm --prefix frontend install
)

echo.
echo ===================================================
where redis-server >nul 2>nul
if %errorlevel% equ 0 (
    echo [0/2] Starting Redis Cache Server on 127.0.0.1:6379...
    start "TripMate AI - Redis" /min cmd /c "redis-server"
    timeout /t 1 >nul
) else (
    echo [INFO] redis-server not found in PATH; continuing without local Redis.
)
echo [1/2] Starting FastAPI Backend on http://127.0.0.1:8000...
start "TripMate AI - Backend" cmd /k "call .venv\Scripts\activate.bat && python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"

echo [2/2] Starting React Frontend on http://localhost:5173...
start "TripMate AI - Frontend" cmd /k "npm run dev"

echo.
echo ===================================================
echo Both services are booting up!
echo - Frontend UI:   http://localhost:5173
echo - Backend API:   http://127.0.0.1:8000
echo - Swagger Docs:  http://127.0.0.1:8000/docs
echo - Monitoring:    http://localhost:5173/monitoring
echo ===================================================
echo.
echo Opening browser in 3 seconds...
timeout /t 3 >nul
start http://localhost:5173
echo.
pause
