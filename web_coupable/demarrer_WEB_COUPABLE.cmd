@echo off
rem Lancement de Trouve le coupable, a double-cliquer : garde la fenetre ouverte en cas d'erreur.
chcp 65001 >nul
cd /d "%~dp0"
attrib +h "%~dp0*.sh" >nul 2>nul
set COUPABLE_RELANCEUR=1
:encore
where cargo >nul 2>nul || (echo [X] Rust est necessaire : https://rustup.rs & goto echec)
cargo build --release -p coupable --bins || goto echec
target\release\coupable.exe %*
if %errorlevel%==75 goto encore
if not errorlevel 1 exit /b 0
:echec
echo.
echo [X] Le demarrage a echoue. La raison est ecrite au-dessus.
echo.
pause
exit /b 1
