@echo off
chcp 65001 >nul
title Vuno Vision - Yayinla

cd /d "%~dp0"

:: electron-builder, winCodeSign paketini acarken sembolik link olusturur ve bu
:: Windows'ta yonetici hakki (veya Developer Mode) gerektirir. Yetki yoksa script
:: UAC ile yeniden baslatilir; olmazsa asagidaki derleme "Cannot create symbolic
:: link" hatasiyla durur.
powershell -NoProfile -Command "$dev=(Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock' -Name AllowDevelopmentWithoutDevLicense -ErrorAction SilentlyContinue).AllowDevelopmentWithoutDevLicense; $adm=([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator); if (-not $adm -and $dev -ne 1) { Write-Host 'Yonetici hakki gerekiyor, UAC onayi istenecek...' -ForegroundColor Yellow; Start-Process -FilePath '%~f0' -WorkingDirectory '%~dp0' -Verb RunAs; exit 1 }"
if errorlevel 1 exit /b

echo Vuno Vision yayinlama sihirbazi basliyor...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publish.ps1"
echo.
pause
