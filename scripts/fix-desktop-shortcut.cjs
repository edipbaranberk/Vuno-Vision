const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const exePath = path.resolve(__dirname, '../release/win-unpacked/Vuno Vision.exe');
const workDir = path.resolve(__dirname, '../release/win-unpacked');
const iconPath = path.resolve(__dirname, '../build/icon.ico');
const desktopPath = path.join(process.env.USERPROFILE, 'Desktop');
const lnkPath = path.join(desktopPath, 'Vuno Vision.lnk');

console.log('exePath:', exePath, 'exists:', fs.existsSync(exePath));
console.log('workDir:', workDir, 'exists:', fs.existsSync(workDir));
console.log('iconPath:', iconPath, 'exists:', fs.existsSync(iconPath));

const psScript = `
$sh = New-Object -ComObject WScript.Shell
$sc = $sh.CreateShortcut("${lnkPath}")
$sc.TargetPath = "${exePath}"
$sc.WorkingDirectory = "${workDir}"
$sc.IconLocation = "${iconPath},0"
$sc.Save()
Write-Host "Shortcut created successfully!"
`;

const psPath = path.resolve(__dirname, 'temp-fix-lnk.ps1');
// Write with UTF-8 BOM (\uFEFF)
fs.writeFileSync(psPath, '\uFEFF' + psScript, 'utf8');

try {
  const cmd = `powershell -ExecutionPolicy Bypass -File "${psPath}"`;
  execSync(cmd, { stdio: 'inherit' });
} finally {
  if (fs.existsSync(psPath)) fs.unlinkSync(psPath);
}
