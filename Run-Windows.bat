@echo off
setlocal
cd /d "%~dp0"
if not exist "ClarityMap.exe" goto build
fc /b VERSION ClarityMap.build-version >nul 2>nul
if errorlevel 1 goto build
start "" "%~dp0ClarityMap.exe"
exit /b
:build
call "%~dp0Build-Windows-Auto.bat"
exit /b
