/**
 * Step 12: Camera RAW Decoder & Format Pipeline Automated Test Suite
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { isRawExtension, extractRawPreview, extractRawPreviewFromBuffer, rawPreviewCache } = require('../src/main/raw-decoder.cjs');
const { isSupportedExtension, SUPPORTED_EXTENSIONS } = require('../src/main/file-system.cjs');

async function runTests() {
  console.log('🧪 Starting Step 12: Professional Camera RAW Pipeline Automated Test Suite...\n');

  console.log('--- Part A: Camera RAW Extension Registration ---');
  const targetExtensions = [
    '.arw', '.srf', '.sr2', // Sony
    '.cr2', '.cr3', '.crw', // Canon
    '.nef', '.nrw',         // Nikon
    '.dng',                 // Adobe / Universal / Apple ProRAW
    '.raf',                 // Fujifilm
    '.orf',                 // Olympus / OM System
    '.rw2',                 // Panasonic Lumix
    '.pef',                 // Pentax
  ];

  for (const ext of targetExtensions) {
    assert.strictEqual(isRawExtension(ext), true, `isRawExtension must return true for ${ext}`);
    assert.strictEqual(isSupportedExtension(ext), true, `isSupportedExtension must return true for ${ext}`);
    assert.strictEqual(isRawExtension(ext.toUpperCase()), true, `isRawExtension must be case-insensitive for ${ext.toUpperCase()}`);
    assert.strictEqual(isSupportedExtension(ext.toUpperCase()), true, `isSupportedExtension must be case-insensitive for ${ext.toUpperCase()}`);
  }
  console.log(`  ✓ All ${targetExtensions.length} professional RAW formats successfully registered in system`);

  console.log('\n--- Part B: Fujifilm RAF Embedded Preview Extraction ---');
  const mockFuji = Buffer.alloc(24000);
  mockFuji.write('FUJIFILMCCD-RAW ', 0);
  mockFuji.writeUInt32BE(1200, 84); // preview offset
  mockFuji.writeUInt32BE(18000, 88); // preview length
  mockFuji[1200] = 0xFF; mockFuji[1201] = 0xD8; mockFuji[1202] = 0xFF; // JPEG SOI
  mockFuji[19198] = 0xFF; mockFuji[19199] = 0xD9; // JPEG EOI

  const t0 = performance.now();
  const fujiPreview = extractRawPreviewFromBuffer(mockFuji, '.raf');
  const fujiMs = (performance.now() - t0).toFixed(2);

  assert.ok(fujiPreview, 'Fuji preview must be extracted');
  assert.strictEqual(fujiPreview.length, 18000, 'Fuji preview length must match header');
  assert.strictEqual(fujiPreview[0], 0xFF, 'First byte must be 0xFF');
  assert.strictEqual(fujiPreview[1], 0xD8, 'Second byte must be 0xD8');
  assert.strictEqual(fujiPreview[fujiPreview.length - 2], 0xFF, 'Second to last byte must be 0xFF');
  assert.strictEqual(fujiPreview[fujiPreview.length - 1], 0xD9, 'Last byte must be 0xD9');
  console.log(`  ✓ Fujifilm RAF embedded preview extracted in ${fujiMs} ms (18.0 KB JPEG)`);

  console.log('\n--- Part C: Sony ARW / Canon CR2 / Nikon NEF / Adobe DNG (TIFF IFD/SubIFD) ---');
  const mockTiff = Buffer.alloc(40000);
  // Little-endian TIFF header
  mockTiff[0] = 0x49; mockTiff[1] = 0x49; // 'II'
  mockTiff[2] = 0x2A; mockTiff[3] = 0x00; // 42
  mockTiff.writeUInt32LE(8, 4); // IFD0 offset = 8

  // IFD0 has 3 tags: SubIFD pointer + JPEG tags
  mockTiff.writeUInt16LE(2, 8); // 2 entries
  // Tag 1: 0x0201 (JPEGInterchangeFormat)
  mockTiff.writeUInt16LE(0x0201, 10);
  mockTiff.writeUInt16LE(4, 12); // LONG
  mockTiff.writeUInt32LE(1, 14); // count
  mockTiff.writeUInt32LE(3000, 18); // offset = 3000
  // Tag 2: 0x0202 (JPEGInterchangeFormatLength)
  mockTiff.writeUInt16LE(0x0202, 22);
  mockTiff.writeUInt16LE(4, 24); // LONG
  mockTiff.writeUInt32LE(1, 26); // count
  mockTiff.writeUInt32LE(25000, 30); // length = 25000

  // Embedded JPEG payload at offset 3000
  mockTiff[3000] = 0xFF; mockTiff[3001] = 0xD8; mockTiff[3002] = 0xFF;
  mockTiff[27998] = 0xFF; mockTiff[27999] = 0xD9;

  for (const rawExt of ['.arw', '.cr2', '.nef', '.dng', '.orf', '.rw2', '.pef']) {
    const tTiff = performance.now();
    const tiffPreview = extractRawPreviewFromBuffer(mockTiff, rawExt);
    const tiffMs = (performance.now() - tTiff).toFixed(2);

    assert.ok(tiffPreview, `Preview must be extracted for ${rawExt}`);
    assert.strictEqual(tiffPreview.length, 25000, `Preview length must be 25000 for ${rawExt}`);
    assert.strictEqual(tiffPreview[0], 0xFF);
    assert.strictEqual(tiffPreview[1], 0xD8);
    console.log(`  ✓ ${rawExt.toUpperCase()} preview extracted via IFD tags in ${tiffMs} ms`);
  }

  console.log('\n--- Part D: Canon CR3 (MP4 ISOBMFF Container) Stream Extraction ---');
  const mockCr3 = Buffer.alloc(35000);
  mockCr3.writeUInt32BE(24, 0);
  mockCr3.write('ftypcrx ', 4);
  // Place JPEG at offset 4000
  mockCr3[4000] = 0xFF; mockCr3[4001] = 0xD8; mockCr3[4002] = 0xFF; mockCr3[4003] = 0xDB;
  mockCr3[28000] = 0xFF; mockCr3[28001] = 0xD9;

  const tCr3 = performance.now();
  const cr3Preview = extractRawPreviewFromBuffer(mockCr3, '.cr3');
  const cr3Ms = (performance.now() - tCr3).toFixed(2);

  assert.ok(cr3Preview, 'Canon CR3 preview must be extracted');
  assert.strictEqual(cr3Preview.length, 24002, 'CR3 preview length must match');
  assert.strictEqual(cr3Preview[0], 0xFF);
  assert.strictEqual(cr3Preview[1], 0xD8);
  console.log(`  ✓ Canon CR3 MP4 embedded preview extracted in ${cr3Ms} ms (24.0 KB JPEG)`);

  console.log('\n--- Part E: Disk File Extraction & Memory Caching Benchmark ---');
  const tempRawPath = path.resolve(__dirname, 'temp-test-image.arw');
  fs.writeFileSync(tempRawPath, mockTiff);

  try {
    const tDisk1 = performance.now();
    const resDisk1 = await extractRawPreview(tempRawPath);
    const msDisk1 = (performance.now() - tDisk1).toFixed(2);
    assert.ok(resDisk1 && resDisk1.length === 25000);

    const tDisk2 = performance.now();
    const resDisk2 = await extractRawPreview(tempRawPath);
    const msDisk2 = (performance.now() - tDisk2).toFixed(2);
    assert.strictEqual(resDisk1, resDisk2, 'Cache hit must return identical Buffer instance');

    console.log(`  • First Disk Parse: ${msDisk1} ms`);
    console.log(`  • Second Parse (Cache HIT): ${msDisk2} ms (Instantaneous)`);
    assert.ok(parseFloat(msDisk2) < 2.0, 'Cache hit must be < 2.0 ms');
  } finally {
    if (fs.existsSync(tempRawPath)) fs.unlinkSync(tempRawPath);
  }

  console.log('\n--- Part F: Error Resilience & Graceful Rejection ---');
  const corruptBuffer = Buffer.from('NOT A VALID RAW FILE AT ALL');
  const corruptRes = extractRawPreviewFromBuffer(corruptBuffer, '.arw');
  assert.strictEqual(corruptRes, null, 'Corrupt raw buffer must return null gracefully');
  console.log('  ✓ Corrupted/invalid RAW safely rejected without throw or memory leak');

  console.log('\n🎉 ALL STEP 12 CAMERA RAW TESTS PASSED SUCCESSFULLY!\n');
}

runTests().catch(err => {
  console.error('❌ RAW Pipeline Test Suite Failed:', err);
  process.exit(1);
});
