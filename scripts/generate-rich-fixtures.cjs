const fs = require('fs');
const path = require('path');

const fixturesDir = path.resolve(__dirname, '../test-fixtures');
if (!fs.existsSync(fixturesDir)) {
  fs.mkdirSync(fixturesDir, { recursive: true });
}

/**
 * Generate a valid 24-bit uncompressed BMP file in pure Node.js
 */
function createBMP(width, height, r = 100, g = 149, b = 237) {
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;

  const buf = Buffer.alloc(fileSize);

  // BITMAPFILEHEADER (14 bytes)
  buf.write('BM', 0);
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(0, 6); // reserved
  buf.writeUInt32LE(54, 10); // offset to pixels

  // BITMAPINFOHEADER (40 bytes)
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26); // planes
  buf.writeUInt16LE(24, 28); // bits per pixel
  buf.writeUInt32LE(0, 30); // compression BI_RGB
  buf.writeUInt32LE(pixelArraySize, 34);
  buf.writeInt32LE(2835, 38); // horizontal res (72 dpi)
  buf.writeInt32LE(2835, 42); // vertical res (72 dpi)
  buf.writeUInt32LE(0, 46);
  buf.writeUInt32LE(0, 50);

  // Pixel data (BGR format, bottom-to-top)
  let offset = 54;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      buf[offset] = b;     // Blue
      buf[offset + 1] = g; // Green
      buf[offset + 2] = r; // Red
      offset += 3;
    }
    // Padding
    const padding = rowSize - (width * 3);
    offset += padding;
  }

  return buf;
}

console.log('Generating rich test fixtures...');

// 1. High-Res 1080p (1920x1080) BMP
const bmp1080 = createBMP(1920, 1080, 41, 128, 185);
fs.writeFileSync(path.join(fixturesDir, 'res_1080p.bmp'), bmp1080);
console.log('  ✓ Created 1080p (1920x1080) BMP');

// 2. High-Res 4K (3840x2160) BMP
// To keep file sizes reasonable on disk, let's create a 4K SVG and 4K BMP
const svg4K = `
<svg width="3840" height="2160" viewBox="0 0 3840 2160" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g4k" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4f46e5"/>
      <stop offset="50%" stop-color="#06b6d4"/>
      <stop offset="100%" stop-color="#ec4899"/>
    </linearGradient>
  </defs>
  <rect width="3840" height="2160" fill="url(#g4k)"/>
  <circle cx="1920" cy="1080" r="600" fill="rgba(255,255,255,0.15)" stroke="#ffffff" stroke-width="8"/>
  <text x="1920" y="1080" font-family="sans-serif" font-size="120" font-weight="bold" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">4K TEST (3840 × 2160)</text>
</svg>`.trim();
fs.writeFileSync(path.join(fixturesDir, 'res_4k_test.svg'), svg4K);
console.log('  ✓ Created 4K (3840x2160) SVG');

// 3. Ultra High-Res 8K (7680x4320) & 48 MP (8000x6000) SVG
const svg8K = `
<svg width="7680" height="4320" viewBox="0 0 7680 4320" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="g8k" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#8b5cf6"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </radialGradient>
  </defs>
  <rect width="7680" height="4320" fill="url(#g8k)"/>
  <text x="3840" y="2160" font-family="sans-serif" font-size="240" font-weight="bold" fill="#38bdf8" text-anchor="middle">8K MASTER (7680 × 4320)</text>
</svg>`.trim();
fs.writeFileSync(path.join(fixturesDir, 'res_8k_master.svg'), svg8K);
console.log('  ✓ Created 8K (7680x4320) SVG');

const svg48MP = `
<svg width="8000" height="6000" viewBox="0 0 8000 6000" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="g48" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ec4899"/>
      <stop offset="50%" stop-color="#8b5cf6"/>
      <stop offset="100%" stop-color="#090d16"/>
    </radialGradient>
  </defs>
  <rect width="8000" height="6000" fill="url(#g48)"/>
  <circle cx="4000" cy="3000" r="1800" fill="none" stroke="#38bdf8" stroke-width="24"/>
  <text x="4000" y="3000" font-family="sans-serif" font-size="320" font-weight="bold" fill="#ffffff" text-anchor="middle">48 MP PRO (8000 × 6000)</text>
</svg>`.trim();
fs.writeFileSync(path.join(fixturesDir, 'res_48mp_pro.svg'), svg48MP);
console.log('  ✓ Created 48 MP (8000x6000) SVG');

// 4. Edge Cases: Empty file & Corrupt file
fs.writeFileSync(path.join(fixturesDir, 'empty_file.png'), Buffer.alloc(0));
fs.writeFileSync(path.join(fixturesDir, 'empty.heic'), Buffer.alloc(0));
fs.writeFileSync(path.join(fixturesDir, 'corrupt_image.jpg'), Buffer.from('NOT_A_VALID_JPEG_HEADER'));
fs.writeFileSync(path.join(fixturesDir, 'corrupt_image.heic'), Buffer.from('NOT_A_VALID_HEIC_HEADER'));
console.log('  ✓ Created empty and corrupt edge case files for PNG, JPG, and HEIC');

console.log('All rich fixtures ready in test-fixtures/');
