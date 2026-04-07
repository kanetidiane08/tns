@echo off
echo ========================================
echo   TNS - Signal Processor
echo   Demarrage de l'application
echo ========================================
echo.

cd backend

echo Verification de l'environnement virtuel...
if not exist "venv\" (
    echo Creation de l'environnement virtuel...
    python -m venv venv
    echo.
)

echo Activation de l'environnement virtuel...
call venv\Scripts\activate.bat

echo Installation/Mise a jour des dependances...
pip install -r requirements.txt --quiet

echo.
echo ========================================
echo   Serveur demarre sur:
echo   http://localhost:5000
echo ========================================
echo.
echo Appuyez sur Ctrl+C pour arreter le serveur
echo.

python app.py

pause
