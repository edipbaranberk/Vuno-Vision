const fs = require('fs');
const path = require('path');
const asar = require('@electron/asar');

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

async function main() {
  console.log('1. Starting custom pack...');
  const root = path.resolve(__dirname, '..');
  const staging = path.join(root, 'temp-pack');

  if (fs.existsSync(staging)) {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  fs.mkdirSync(staging, { recursive: true });

  console.log('2. Copying dist...');
  copyDir(path.join(root, 'dist'), path.join(staging, 'dist'));

  console.log('3. Copying src...');
  copyDir(path.join(root, 'src'), path.join(staging, 'src'));

  console.log('4. Copying package.json...');
  fs.copyFileSync(path.join(root, 'package.json'), path.join(staging, 'package.json'));

  console.log('5. Copying runtime dependencies...');
  const stgNm = path.join(staging, 'node_modules');
  fs.mkdirSync(stgNm, { recursive: true });
  copyDir(path.join(root, 'node_modules', 'exifr'), path.join(stgNm, 'exifr'));
  copyDir(path.join(root, 'node_modules', 'heic-decode'), path.join(stgNm, 'heic-decode'));
  copyDir(path.join(root, 'node_modules', 'libheif-js'), path.join(stgNm, 'libheif-js'));

  const targetAsar = path.join(root, 'release', 'win-unpacked', 'resources', 'app.asar');
  console.log('6. Packing asar package to:', targetAsar);
  await asar.createPackage(staging, targetAsar);

  console.log('7. Cleaning staging...');
  fs.rmSync(staging, { recursive: true, force: true });
  console.log('✓ SUCCESS: release/win-unpacked/resources/app.asar has been updated with latest code!');
}

main().catch(err => {
  console.error('PACK_ERROR:', err);
  process.exit(1);
});
