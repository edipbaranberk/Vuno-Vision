const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const desktopPath = path.join(process.env.USERPROFILE, 'Desktop');
const shortcutPath = path.join(desktopPath, 'Vuno Vision.lnk');

// Standard Windows AppData directory for local app icons (100% pure ASCII path)
const appDataDir = path.join(process.env.LOCALAPPDATA, 'VunoVision');
if (!fs.existsSync(appDataDir)) {
  fs.mkdirSync(appDataDir, { recursive: true });
}

const sourceIcon = path.resolve(__dirname, '../build/icon.ico');
const targetIcon = path.join(appDataDir, 'icon.ico');

// Copy icon to AppData location
fs.copyFileSync(sourceIcon, targetIcon);
console.log('✓ Copied icon to AppData:', targetIcon);

// Also copy to release/win-unpacked
const unpackedDir = path.resolve(__dirname, '../release/win-unpacked');
if (fs.existsSync(unpackedDir)) {
  fs.copyFileSync(sourceIcon, path.join(unpackedDir, 'icon.ico'));
  const resDir = path.join(unpackedDir, 'resources');
  if (fs.existsSync(resDir)) {
    fs.copyFileSync(sourceIcon, path.join(resDir, 'icon.ico'));
  }
}

// 8.3 short path for project folder
let shortDir = '';
try {
  shortDir = execSync('cmd.exe /c "for %I in (.) do @echo %~fsI"', {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8'
  }).trim();
} catch (e) {
  shortDir = path.resolve(__dirname, '..');
}

const exeShortPath = path.join(shortDir, 'release\\win-unpacked\\Vuno Vision.exe');
const workShortPath = path.join(shortDir, 'release\\win-unpacked');

console.log('Short Exe Path:', exeShortPath);
console.log('Target Icon Path:', targetIcon);

// Write PowerShell script with UTF-8 BOM
const psContent = `
$sh = New-Object -ComObject WScript.Shell
$sc = $sh.CreateShortcut("${shortcutPath.replace(/\\/g, '\\\\')}")
$sc.TargetPath = "${exeShortPath.replace(/\\/g, '\\\\')}"
$sc.WorkingDirectory = "${workShortPath.replace(/\\/g, '\\\\')}"
$sc.IconLocation = "${targetIcon.replace(/\\/g, '\\\\')},0"
$sc.Description = "Vuno Vision - Modern Windows Resim Görüntüleyici"
$sc.Save()
Write-Host "Updated desktop shortcut icon to: $($sc.IconLocation)"
`;

const psPath = path.resolve(__dirname, 'temp_update_sc.ps1');
fs.writeFileSync(psPath, '\uFEFF' + psContent, 'utf8');

try {
  const result = execSync(`powershell -ExecutionPolicy Bypass -File "${psPath}"`, { encoding: 'utf8' });
  console.log(result.trim());
} finally {
  if (fs.existsSync(psPath)) fs.unlinkSync(psPath);
}

// Refresh shell icons
try {
  execSync('ie4uinit.exe -show');
  console.log('✓ Refreshed Windows shell icon cache');
} catch (e) {
  // ignore
}
