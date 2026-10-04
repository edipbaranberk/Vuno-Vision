const { app, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(async () => {
  try {
    const sourcePath = 'C:\\Users\\edipbaranberk\\.gemini\\antigravity-ide\\brain\\0416af42-3d2a-4648-9158-b14dcac46f28\\vuno_vision_app_icon_1791112024569.jpg';
    if (!fs.existsSync(sourcePath)) {
      throw new Error(`Source image not found at ${sourcePath}`);
    }

    console.log('Loading source logo from:', sourcePath);
    const masterImage = nativeImage.createFromPath(sourcePath);
    const masterSize = masterImage.getSize();
    console.log(`Source dimensions: ${masterSize.width} × ${masterSize.height}`);

    const buildDir = path.resolve(__dirname, '../build');
    const rendererAssetsDir = path.resolve(__dirname, '../src/renderer/assets');

    if (!fs.existsSync(buildDir)) fs.mkdirSync(buildDir, { recursive: true });
    if (!fs.existsSync(rendererAssetsDir)) fs.mkdirSync(rendererAssetsDir, { recursive: true });

    // 1. High-Res PNGs
    const img512 = masterImage.resize({ width: 512, height: 512, quality: 'best' });
    const img256 = masterImage.resize({ width: 256, height: 256, quality: 'best' });
    const img128 = masterImage.resize({ width: 128, height: 128, quality: 'best' });
    const img64 = masterImage.resize({ width: 64, height: 64, quality: 'best' });
    const img48 = masterImage.resize({ width: 48, height: 48, quality: 'best' });
    const img32 = masterImage.resize({ width: 32, height: 32, quality: 'best' });
    const img16 = masterImage.resize({ width: 16, height: 16, quality: 'best' });

    // Save build/icon.png
    fs.writeFileSync(path.join(buildDir, 'icon.png'), img512.toPNG());
    console.log('✓ Wrote build/icon.png (512x512)');

    // Save src/renderer/assets/logo.png
    fs.writeFileSync(path.join(rendererAssetsDir, 'logo.png'), img256.toPNG());
    console.log('✓ Wrote src/renderer/assets/logo.png (256x256)');

    // Save smaller sizes for favicon / icons
    fs.writeFileSync(path.join(rendererAssetsDir, 'logo-32.png'), img32.toPNG());
    fs.writeFileSync(path.join(rendererAssetsDir, 'logo-64.png'), img64.toPNG());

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
    for (const item of sizes) {
      const entry = Buffer.alloc(icoDirEntrySize);
      entry.writeUInt8(item.width >= 256 ? 0 : item.width, 0);
      entry.writeUInt8(item.height >= 256 ? 0 : item.height, 1);
      entry.writeUInt8(0, 2); // Color palette
      entry.writeUInt8(0, 3); // Reserved
      entry.writeUInt16LE(1, 4); // Color planes
      entry.writeUInt16LE(32, 6); // Bits per pixel
      entry.writeUInt32LE(item.buffer.length, 8); // Image size in bytes
      entry.writeUInt32LE(offset, 12); // File offset
      dirEntries.push(entry);
      offset += item.buffer.length;
    }

    const icoBuffer = Buffer.concat([header, ...dirEntries, ...sizes.map(s => s.buffer)]);
    fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);
    console.log('✓ Wrote build/icon.ico with 6 resolutions (16 to 256)');

    fs.writeFileSync(path.join(rendererAssetsDir, 'logo.ico'), icoBuffer);
    console.log('✓ Wrote src/renderer/assets/logo.ico');

    app.quit();
  } catch (err) {
    console.error('Error generating icons:', err);
    app.quit();
    process.exit(1);
  }
});
