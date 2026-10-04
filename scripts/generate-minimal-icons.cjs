const { app, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(async () => {
  try {
    const sourcePath = 'C:\\Users\\edipbaranberk\\.gemini\\antigravity-ide\\brain\\0416af42-3d2a-4648-9158-b14dcac46f28\\vuno_clean_fluent_blue_1791114348447.jpg';
    if (!fs.existsSync(sourcePath)) {
      throw new Error(`Source image not found at ${sourcePath}`);
    }

    console.log('Loading minimal clean logo from:', sourcePath);
    const rawImage = nativeImage.createFromPath(sourcePath);
    console.log('Original size:', rawImage.getSize());

    // Crop precisely to the squircle [252, 252, 520, 520]
    const croppedImage = rawImage.crop({ x: 252, y: 252, width: 520, height: 520 });
    console.log('Cropped squircle size:', croppedImage.getSize());

    const buildDir = path.resolve(__dirname, '../build');
    const rendererAssetsDir = path.resolve(__dirname, '../src/renderer/assets');
    const publicDir = path.resolve(__dirname, '../src/renderer/public');

    if (!fs.existsSync(buildDir)) fs.mkdirSync(buildDir, { recursive: true });
    if (!fs.existsSync(rendererAssetsDir)) fs.mkdirSync(rendererAssetsDir, { recursive: true });
    if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

    // 1. High-Res PNGs
    const img512 = croppedImage.resize({ width: 512, height: 512, quality: 'best' });
    const img256 = croppedImage.resize({ width: 256, height: 256, quality: 'best' });
    const img128 = croppedImage.resize({ width: 128, height: 128, quality: 'best' });
    const img64 = croppedImage.resize({ width: 64, height: 64, quality: 'best' });
    const img48 = croppedImage.resize({ width: 48, height: 48, quality: 'best' });
    const img32 = croppedImage.resize({ width: 32, height: 32, quality: 'best' });
    const img16 = croppedImage.resize({ width: 16, height: 16, quality: 'best' });

    // Save build/icon.png
    fs.writeFileSync(path.join(buildDir, 'icon.png'), img512.toPNG());
    console.log('✓ Wrote build/icon.png (512x512)');

    // Save renderer assets
    fs.writeFileSync(path.join(rendererAssetsDir, 'logo.png'), img256.toPNG());
    fs.writeFileSync(path.join(rendererAssetsDir, 'logo-32.png'), img32.toPNG());
    fs.writeFileSync(path.join(rendererAssetsDir, 'logo-64.png'), img64.toPNG());
    fs.writeFileSync(path.join(publicDir, 'logo.png'), img256.toPNG());
    console.log('✓ Wrote renderer logo assets');

    // 2. Windows Multi-Resolution ICO Builder
    const sizes = [
      { width: 256, height: 256, buffer: img256.toPNG() },
      { width: 128, height: 128, buffer: img128.toPNG() },
      { width: 64, height: 64, buffer: img64.toPNG() },
      { width: 48, height: 48, buffer: img48.toPNG() },
      { width: 32, height: 32, buffer: img32.toPNG() },
      { width: 16, height: 16, buffer: img16.toPNG() },
    ];

    const icoHeaderSize = 6;
    const icoDirEntrySize = 16;
    let offset = icoHeaderSize + (sizes.length * icoDirEntrySize);

    const header = Buffer.alloc(icoHeaderSize);
    header.writeUInt16LE(0, 0); // Reserved
    header.writeUInt16LE(1, 2); // 1 = ICO format
    header.writeUInt16LE(sizes.length, 4); // Number of images

    const dirEntries = [];
    const imageBuffers = [];

    for (const item of sizes) {
      const entry = Buffer.alloc(icoDirEntrySize);
      entry.writeUInt8(item.width === 256 ? 0 : item.width, 0);
      entry.writeUInt8(item.height === 256 ? 0 : item.height, 1);
      entry.writeUInt8(0, 2); // Color palette
      entry.writeUInt8(0, 3); // Reserved
      entry.writeUInt16LE(1, 4); // Color planes
      entry.writeUInt16LE(32, 6); // Bits per pixel
      entry.writeUInt32LE(item.buffer.length, 8); // Size of image data
      entry.writeUInt32LE(offset, 12); // Offset to image data

      dirEntries.push(entry);
      imageBuffers.push(item.buffer);
      offset += item.buffer.length;
    }

    const icoBuffer = Buffer.concat([header, ...dirEntries, ...imageBuffers]);
    fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);
    fs.writeFileSync(path.join(rendererAssetsDir, 'logo.ico'), icoBuffer);
    fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuffer);
    console.log('✓ Wrote build/icon.ico, logo.ico, favicon.ico');

    app.exit(0);
  } catch (err) {
    console.error('Failed to generate minimal icons:', err);
    app.exit(1);
  }
});
