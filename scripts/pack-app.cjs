/**
 * Fast local pack script for Vuno Vision:
 * Builds Vite assets and directly packs them into release/win-unpacked/resources/app.asar
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const asarTarget = path.join(rootDir, 'release', 'win-unpacked', 'resources', 'app.asar');
const tempDir = path.join(rootDir, 'temp_pack_staging');

console.log('1. Building Vite production bundle...');
execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });

console.log('2. Staging assets for app.asar...');
if (fs.existsSync(tempDir)) {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
fs.mkdirSync(tempDir, { recursive: true });

// Extract existing node_modules from current asar if available, or copy from node_modules
if (fs.existsSync(asarTarget)) {
  try {
    execSync(`npx asar extract "${asarTarget}" "${tempDir}"`, { cwd: rootDir, stdio: 'pipe' });
  } catch (err) {
    console.warn('Note: Could not extract existing asar, will populate fresh:', err.message);
  }
}

// Copy fresh dist and src
const copyDirSync = (src, dest) => {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
};

console.log('3. Updating dist and src in staging...');
copyDirSync(path.join(rootDir, 'dist'), path.join(tempDir, 'dist'));
copyDirSync(path.join(rootDir, 'src'), path.join(tempDir, 'src'));

// Ensure minimal package.json
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const runtimePkg = {
  name: pkg.name,
  version: pkg.version,
  main: pkg.main,
  type: pkg.type,
  dependencies: pkg.dependencies
};
fs.writeFileSync(path.join(tempDir, 'package.json'), JSON.stringify(runtimePkg, null, 2));

console.log('4. Packing into app.asar...');
fs.mkdirSync(path.dirname(asarTarget), { recursive: true });
execSync(`npx asar pack "${tempDir}" "${asarTarget}"`, { cwd: rootDir, stdio: 'inherit' });

console.log('5. Cleaning staging...');
fs.rmSync(tempDir, { recursive: true, force: true });

console.log('✓ Successfully packed latest Vuno Vision into release/win-unpacked/resources/app.asar!');
