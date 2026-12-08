@echo off
title OTTER AI - Stop All Servers
echo Stopping OTTER AI servers (Frontend 5173, Backend 8000, Redis 6379)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "foreach ($p in 5173,8000,6379) { $conns = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; if ($conns) { foreach ($c in $conns) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue; Write-Host ('Stopped PID ' + $c.OwningProcess + ' on port ' + $p) } } else { Write-Host ('Port ' + $p + ' already stopped') } }"
echo.
echo All OTTER servers stopped!
ping -n 3 127.0.0.1 >nul
