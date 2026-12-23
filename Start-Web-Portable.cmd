@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is required. & pause & exit /b 1)
set GYO_PORTABLE=1
set GYO_JOB_MODE=portable
node server.mjs
pause
