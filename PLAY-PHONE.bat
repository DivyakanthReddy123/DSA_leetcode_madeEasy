@echo off
rem OPTIMAL// on your phone: serves the site on your home Wi-Fi and prints the address to open on your phone.
rem Progress syncs between this PC and the phone through this window - keep it open while you play.
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install Python 3 from https://www.python.org and try again.
  pause
  exit /b 1
)
title OPTIMAL// (phone mode) - close this window to stop the server
echo.
echo  Windows may ask whether Python can use your network: allow PRIVATE networks only.
echo  Your phone must be on the same Wi-Fi as this PC.
echo.
python tools\serve.py --lan
pause
