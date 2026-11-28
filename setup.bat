@echo off
title IPTV Player - Setup
color 0A

echo ========================================
echo    IPTV Player - Quick Setup
echo ========================================
echo.

REM Step 1: Copy M3U file
echo [1/2] Copying your IPTV playlist...
copy "C:\Users\kuzma\Downloads\tv_channels_5c789c3dc7_plus.m3u" "C:\Users\kuzma\Desktop\IPTV\tv_channels_5c789c3dc7_plus.m3u" >nul 2>&1
if errorlevel 1 (
    echo     ⚠️  File not found in Downloads folder.
    echo     Please copy your .m3u file to:
    echo     C:\Users\kuzma\Desktop\IPTV\
    echo     Then run this script again.
    pause
    exit /b 1
)
echo     ✓ Copied successfully!
echo.

REM Step 2: Install dependencies
echo [2/2] Installing React and dependencies...
cd /d "C:\Users\kuzma\Desktop\IPTV"
call npm install >nul 2>&1
if errorlevel 1 (
    echo     ⚠️  npm install failed.
    echo     Make sure Node.js is installed (node --version)
    pause
    exit /b 1
)
echo     ✓ Done!
echo.

echo ========================================
echo    Ready! To start the app:
echo.
echo    1. Run: npm run dev
echo    2. Open: http://localhost:5173
echo ========================================
echo.
pause
