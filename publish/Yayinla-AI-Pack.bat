@echo off
chcp 65001 >nul
title Vuno Vision - AI Paketi Yayinla

cd /d "%~dp0"
echo Vuno Vision Yerel AI Paketi R2'ye yukleniyor...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publish-ai-pack.ps1"
echo.
pause
