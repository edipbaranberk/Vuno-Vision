/**
 * Automated Test Suite for Windows Integration & Apple Live Photos
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { checkLivePhotoCompanion } = require('../src/main/windows-integration.cjs');

async function runTests() {
  console.log('\n======================================================');
  console.log('🧪 RUNNING WINDOWS INTEGRATION & LIVE PHOTOS TESTS');
  console.log('======================================================\n');

  // Test 1: Apple Live Photo Companion Video Detection
  console.log('TEST 1: Apple Live Photos Companion Video Detection');
  const tempDir = path.join(__dirname, 'temp_live_photo_test');
  fs.mkdirSync(tempDir, { recursive: true });

  const heicPath = path.join(tempDir, 'IMG_9821.HEIC');
  const movPath = path.join(tempDir, 'IMG_9821.mov');
  const jpgPath = path.join(tempDir, 'PHOTO_3310.JPG');
  const mp4Path = path.join(tempDir, 'PHOTO_3310.MP4');
  const soloPath = path.join(tempDir, 'SOLO_IMAGE.PNG');

  // Create dummy files (> 1024 bytes)
  fs.writeFileSync(heicPath, Buffer.alloc(2048));
  fs.writeFileSync(movPath, Buffer.alloc(5000));
  fs.writeFileSync(jpgPath, Buffer.alloc(2048));
  fs.writeFileSync(mp4Path, Buffer.alloc(4000));
  fs.writeFileSync(soloPath, Buffer.alloc(2048));

  const res1 = checkLivePhotoCompanion(heicPath);
  assert.strictEqual(res1.hasCompanion, true, 'HEIC with matching .mov must be recognized as Live Photo');
  assert.strictEqual(res1.videoPath, movPath);
  assert.strictEqual(res1.videoExt, '.mov');
  console.log('  ✓ HEIC + MOV companion pair correctly detected.');

  const res2 = checkLivePhotoCompanion(jpgPath);
  assert.strictEqual(res2.hasCompanion, true, 'JPG with matching .MP4 must be recognized as Live Photo');
  assert.strictEqual(res2.videoPath, mp4Path);
  assert.strictEqual(res2.videoExt, '.mp4');
  console.log('  ✓ JPG + MP4 companion pair correctly detected.');

  const res3 = checkLivePhotoCompanion(soloPath);
  assert.strictEqual(res3.hasCompanion, false, 'Solo image without video must not be detected as Live Photo');
  console.log('  ✓ Non-Live image correctly returns hasCompanion: false.');

  // Cleanup
  fs.rmSync(tempDir, { recursive: true, force: true });

  console.log('\n======================================================');
  console.log('🎉 ALL WINDOWS INTEGRATION UNIT TESTS PASSED (%100)');
  console.log('======================================================\n');
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
