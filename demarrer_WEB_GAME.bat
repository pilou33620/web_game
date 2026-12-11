@echo off
rem Lance le launcher de jeux sous Windows (Python 3 requis : https://www.python.org/downloads/).
rem Options : --port <n> (8803 par defaut). Ouvre le navigateur sur http://localhost:8803/
cd /d "%~dp0"
set PORT=8803
if "%1"=="--port" set PORT=%2
start "" cmd /c "timeout /t 2 >nul & start http://localhost:%PORT%/"
where py >nul 2>nul
if %errorlevel%==0 (py -3 launcher\serveur.py --local %*) else (python launcher\serveur.py --local %*)
pause
