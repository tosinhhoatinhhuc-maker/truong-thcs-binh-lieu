@echo off
chcp 65001 >nul
title May chu Web Truong Hoc - Port 3003
cd /d "%~dp0"

echo ==================================================
echo   KHOI DONG WEB TRUONG TH VA THCS BINH LIEU
echo   Trang chu : http://localhost:3003/
echo   Quan tri  : http://localhost:3003/admin.html
echo ==================================================
echo.
echo (Giu cua so nay mo khi dang su dung web; dong cua so de tat may chu)
echo.

start "" "http://localhost:3003/"
"C:\Program Files\nodejs\node.exe" "%~dp0server.js"
pause
