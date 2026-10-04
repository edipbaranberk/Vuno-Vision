const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { handleRecognizeText, runWindowsOcr, ocrCache } = require('../src/main/ocr-backend.cjs');
const { authorizeDirectory } = require('../src/main/protocol.cjs');

async function runTests() {
  console.log('🧪 Starting Step 11: Live Text / Windows Native OCR Automated Test Suite...\n');

  const testImg = path.resolve(__dirname, '../src/renderer/assets/vuno-welcome-banner.png');
  authorizeDirectory(path.dirname(testImg));

  console.log('--- Part A: Native Windows OCR Recognition ---');
  const t0 = Date.now();
  const res1 = await handleRecognizeText({ filePath: testImg });
  const dur1 = Date.now() - t0;

  assert.strictEqual(res1.success, true, 'OCR response must have success=true');
  assert.ok(typeof res1.text === 'string' && res1.text.length > 0, 'Extracted text must not be empty');
  assert.ok(res1.lineCount > 0, 'Line count must be greater than 0');
  assert.ok(Array.isArray(res1.lines), 'Lines must be an array');
  assert.strictEqual(res1.cached, false, 'First run must not be cached');

  console.log(`  ✓ Text recognized in ${dur1} ms: "${res1.text}"`);
  console.log(`  ✓ Line count: ${res1.lineCount}`);

  // Check word boxes
  const firstLine = res1.lines[0];
  assert.ok(firstLine.words.length > 0, 'First line must contain words');
  const firstWord = firstLine.words[0];
  assert.ok(firstWord.box && typeof firstWord.box.x === 'number', 'Word bounding box must have x coordinate');
  assert.ok(firstWord.box.width > 0 && firstWord.box.height > 0, 'Word bounding box must have positive dimensions');
  console.log(`  ✓ Bounding box verified: "${firstWord.text}" at (${firstWord.box.x}, ${firstWord.box.y}) [${firstWord.box.width}x${firstWord.box.height}]`);

  console.log('\n--- Part B: Fast In-Memory Cache Verification ---');
  const tCache = Date.now();
  const resCached = await handleRecognizeText({ filePath: testImg });
  const durCache = Date.now() - tCache;

  assert.strictEqual(resCached.cached, true, 'Second run must be cache hit');
  assert.strictEqual(resCached.text, res1.text, 'Cached text must match original');
  assert.ok(durCache < 20, `Cache hit must be ultra-fast (<20ms), actual: ${durCache}ms`);
  console.log(`  ✓ Cache HIT verified in ${durCache} ms (Instantaneous retrieval)`);

  console.log('\n--- Part C: Buffer-Based OCR Verification ---');
  const imgBuffer = fs.readFileSync(testImg);
  const tBuf = Date.now();
  const resBuf = await handleRecognizeText({ buffer: imgBuffer });
  const durBuf = Date.now() - tBuf;

  assert.strictEqual(resBuf.success, true, 'Buffer OCR must succeed');
  assert.ok(resBuf.lines.length > 0, 'Buffer OCR must return lines');
  console.log(`  ✓ Buffer OCR verified in ${durBuf} ms: "${resBuf.text.slice(0, 30)}..."`);

  console.log('\n--- Part D: Security & Directory Authorization Audit ---');
  let traversalCaught = false;
  try {
    await handleRecognizeText({ filePath: path.join(__dirname, '../..', 'Windows', 'System32', 'cmd.exe') });
  } catch (err) {
    traversalCaught = true;
    assert.ok(err.message.includes('Security Error'), 'Must reject unauthorized or traversal path');
  }
  assert.ok(traversalCaught, 'Security check must block paths outside authorized directories');
  console.log('  ✓ Security Check: Unauthorized path access strictly rejected');

  console.log('\n--- Part E: UTF-8 & Turkish Character Integrity ---');
  // Verify that any recognized text has ZERO Unicode replacement characters (\uFFFD)
  assert.strictEqual(res1.text.includes('\uFFFD'), false, 'OCR text must not contain corrupted replacement character (U+FFFD)');
  assert.strictEqual(resBuf.text.includes('\uFFFD'), false, 'Buffer OCR text must not contain corrupted replacement character (U+FFFD)');
  console.log('  ✓ Character Encoding Verified: 0 replacement characters (U+FFFD), UTF-8 intact');

  console.log('\n🎉 ALL STEP 11 OCR TESTS PASSED SUCCESSFULLY!\n');
}

runTests().catch(err => {
  console.error('❌ OCR Test Suite Failed:', err);
  process.exit(1);
});
