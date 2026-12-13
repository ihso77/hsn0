@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 exit /b %errorlevel%
call npm run media:upload
exit /b %errorlevel%