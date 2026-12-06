#!/usr/bin/env bash
set -e

echo "==================================================="
echo "Starting TripMate AI (FastAPI Backend + React Frontend)"
echo "==================================================="

# 1. Check Python
if ! command -v python3 &> /dev/null && ! command -v python &> /dev/null; then
    echo "[ERROR] Python 3 was not found. Please install Python 3.10+."
    exit 1
fi
PYTHON_CMD="python3"
if ! command -v python3 &> /dev/null; then
    PYTHON_CMD="python"
fi

# 2. Check Node / npm
if ! command -v npm &> /dev/null; then
    echo "[ERROR] npm was not found. Please install Node.js (https://nodejs.org/)."
    exit 1
fi

# 3. Check .env
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
    echo "[.env] Creating .env from .env.example..."
    cp .env.example .env
fi

# 4. Check & create Python virtual environment if missing
if [ ! -d ".venv" ] && [ ! -d "venv" ]; then
    echo "[.venv] Initializing virtual environment (.venv)..."
    $PYTHON_CMD -m venv .venv
    source .venv/bin/activate
    pip install --upgrade pip --quiet
    pip install -r requirements.txt --quiet
    echo "[.venv] Backend dependencies installed."
elif [ -d ".venv" ]; then
    source .venv/bin/activate
elif [ -d "venv" ]; then
    source venv/bin/activate
fi

# 5. Check & install Node dependencies if missing
if [ ! -d "node_modules" ]; then
    echo "[frontend] Installing root dependencies..."
    npm install
fi
if [ ! -d "frontend/node_modules" ]; then
    echo "[frontend] Installing frontend dependencies..."
    npm --prefix frontend install
fi

echo ""
echo "[1/2] Starting FastAPI Backend on http://127.0.0.1:8000..."
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload &
BACKEND_PID=$!

echo "[2/2] Starting React Frontend on http://localhost:5173..."
npm run dev &
FRONTEND_PID=$!

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT

echo ""
echo "==================================================="
echo "Both services are running!"
echo "- Frontend UI:   http://localhost:5173"
echo "- Backend API:   http://127.0.0.1:8000"
echo "- Swagger Docs:  http://127.0.0.1:8000/docs"
echo "- Monitoring:    http://localhost:5173/monitoring"
echo "Press Ctrl+C to terminate both services."
echo "==================================================="
echo ""

wait
