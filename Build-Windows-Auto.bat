@echo off
setlocal
cd /d "%~dp0"
title ClarityMap Launcher

echo Starting ClarityMap...

if exist "%ProgramFiles%\Go\bin\go.exe" (
    set "PATH=%ProgramFiles%\Go\bin;%PATH%"
)

where go.exe >nul 2>&1
if errorlevel 1 (
    echo Installing Go...
    winget install --id GoLang.Go -e --silent --accept-package-agreements --accept-source-agreements
    set "PATH=%ProgramFiles%\Go\bin;%PATH%"
)

where go.exe >nul 2>&1
if errorlevel 1 (
    echo Go installation failed.
    pause
    exit /b 1
)

echo Building ClarityMap...
go build -trimpath -o ClarityMap.exe .

if errorlevel 1 (
    echo Build failed.
    pause
    exit /b 1
)

echo Opening ClarityMap...
start "" "%~dp0ClarityMap.exe"

exit