@echo off
echo Starting OfficeAI...
echo Access your app at: http://localhost:3000
npm start
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] npm start failed. 
    echo Make sure Node.js is installed on your computer.
    echo Falling back to plain Node...
    node server.js
)
pause
