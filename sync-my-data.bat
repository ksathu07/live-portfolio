@echo off
title CLARA Auto-Sync
cd /d "D:\Projects\Agents\Live-portfolio"
node scripts\auto-sync.mjs
echo.
echo Press any key to close this window...
pause >nul