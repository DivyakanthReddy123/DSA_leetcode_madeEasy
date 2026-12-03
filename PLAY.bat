@echo off
rem OPTIMAL// launcher: starts a tiny local server (with video seeking) and opens the site in your browser.
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install Python 3 from https://www.python.org and try again.
  pause
  exit /b 1
)
title OPTIMAL// - close this window to stop the server
python tools\serve.py
pause
