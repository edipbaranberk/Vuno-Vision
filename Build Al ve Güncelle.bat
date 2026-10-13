@echo off
echo ==============================================
echo   Vuno Vision - Derleme ve Guncelleme Araci
echo ==============================================
echo.
cd /d "%~dp0"

echo 1. Eski calisan Vuno Vision islemleri kapatiliyor...
taskkill /f /im "Vuno Vision.exe" >nul 2>&1

echo 2. Vite derlemesi ve app.asar paketlemesi yapiliyor...
call npm run pack

echo.
echo ==============================================
echo   Guncelleme basariyla tamamlandi!
echo   "Vuno Vision Baslat.bat" ile acabilirsiniz.
echo ==============================================
pause
