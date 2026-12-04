@echo off
chcp 65001 >nul
cd /d "%~dp0"

node -e "const fs=require('fs'),p=require('path');const asar='release/win-unpacked/resources/app.asar';if(!fs.existsSync(asar))process.exit(1);const t=fs.statSync(asar).mtimeMs;let dirty=fs.statSync('package.json').mtimeMs>t;function walk(d){if(dirty||!fs.existsSync(d))return;for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=p.join(d,e.name);if(e.isDirectory())walk(f);else if(fs.statSync(f).mtimeMs>t){dirty=true;return;}}}walk('src');process.exit(dirty?1:0);"
if errorlevel 1 (
  echo [Vuno Vision] Yeni degisiklikler algilandi, paketleniyor...
  call npm run pack
)

start "" "%~dp0release\win-unpacked\Vuno Vision.exe" %*
