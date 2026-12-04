const path = require('path');
const assert = require('assert');
const { isSupportedExtension, isVideoExtension, inspectFile, scanDirectory, parseArgv, partitionExistingFiles, pickSurvivorPath, isPathInsideDirectory } = require('../src/main/file-system.cjs');

async function runTests() {
  console.log('🧪 Starting File System & Argv Integration Tests...\n');

  const fixturesDir = path.resolve(__dirname, '../test-fixtures');

  // Test 1: Extension Support & Case Insensitivity
  console.log('Test 1: Extension Support Checks...');
  assert.strictEqual(isSupportedExtension('.jpg'), true);
  assert.strictEqual(isSupportedExtension('.PNG'), true);
  assert.strictEqual(isSupportedExtension('.Heic'), true);
  assert.strictEqual(isSupportedExtension('.avif'), true);
  assert.strictEqual(isSupportedExtension('.gif'), true);
  assert.strictEqual(isSupportedExtension('.GIF'), true);
  assert.strictEqual(isSupportedExtension('.mp4'), true);
  assert.strictEqual(isSupportedExtension('.WEBM'), true);
  assert.strictEqual(isSupportedExtension('.mov'), true);
  assert.strictEqual(isVideoExtension('.mp4'), true);
  assert.strictEqual(isVideoExtension('.MOV'), true);
  assert.strictEqual(isVideoExtension('.jpg'), false);
  assert.strictEqual(isSupportedExtension('.txt'), false);
  assert.strictEqual(isSupportedExtension(''), false);
  console.log('  ✓ Extension tests passed.');

  // Test 2: Inspect Valid File
  console.log('\nTest 2: Inspect Valid File (photo_01.png)...');
  const validPath = path.join(fixturesDir, 'photo_01.png');
  const fileMeta = await inspectFile(validPath);
  assert.strictEqual(fileMeta.name, 'photo_01.png');
  assert.strictEqual(fileMeta.ext, '.png');
  assert.ok(fileMeta.size > 0, 'File size should be > 0');
  console.log(`  ✓ Metadata verified: ${fileMeta.name}, ${fileMeta.size} bytes`);

  // Test 3: Inspect Unsupported File (notes.txt)
  console.log('\nTest 3: Inspect Unsupported File (notes.txt)...');
  const txtPath = path.join(fixturesDir, 'notes.txt');
  await assert.rejects(
    async () => await inspectFile(txtPath),
    /Desteklenmeyen dosya formatı/,
    'Should throw unsupported format error'
  );
  console.log('  ✓ Rejection for unsupported format verified.');

  // Test 4: Inspect Non-Existent File
  console.log('\nTest 4: Inspect Non-Existent File...');
  const fakePath = path.join(fixturesDir, 'ghost_image_999.png');
  await assert.rejects(
    async () => await inspectFile(fakePath),
    /Dosya bulunamadı/,
    'Should throw file not found error'
  );
  console.log('  ✓ Rejection for non-existent file verified.');

  // Test 5: Scan Directory and Natural Sorting
  console.log('\nTest 5: Directory Scan & Natural Sorting...');
  const scanResult = await scanDirectory(validPath);
  console.log(`  ✓ Found ${scanResult.total} supported files in folder (excluding notes.txt).`);
  assert.ok(scanResult.total >= 4, 'Should include camera_test.heic, photo_01.png, photo_02.jpg, photo_10.jpg');

  const fileNames = scanResult.files.map(f => f.name);
  console.log('  Sorted File List:', fileNames);
  
  // Verify natural sorting order: 01, 02, 10
  const idx01 = fileNames.indexOf('photo_01.png');
  const idx02 = fileNames.indexOf('photo_02.jpg');
  const idx10 = fileNames.indexOf('photo_10.jpg');
  assert.ok(idx01 < idx02, 'photo_01 before photo_02');
  assert.ok(idx02 < idx10, 'photo_02 before photo_10');
  assert.strictEqual(scanResult.currentIndex, idx01, 'Current index points to target file');
  console.log('  ✓ Natural sorting verified.');

  // Test 6: CLI Argv Parser
  console.log('\nTest 6: Argv Parsing...');
  const mockArgv1 = ['C:\\Program Files\\electron\\electron.exe', '.', validPath];
  const parsed1 = parseArgv(mockArgv1);
  assert.strictEqual(parsed1, path.resolve(validPath));

  const mockArgvFlags = ['C:\\Program Files\\electron\\electron.exe', '--inspect', '--enable-logging', validPath];
  const parsed2 = parseArgv(mockArgvFlags);
  assert.strictEqual(parsed2, path.resolve(validPath));

  const mockArgvEmpty = ['C:\\Program Files\\electron\\electron.exe', '.'];
  const parsed3 = parseArgv(mockArgvEmpty);
  assert.strictEqual(parsed3, null);
  console.log('  ✓ Argv parsing verified.');

  // Test 7: Drop deleted gallery entries and keep a neighbor
  console.log('\nTest 7: Missing gallery entries are pruned...');
  const ghostPath = path.join(fixturesDir, 'ghost_image_999.png');
  const aliveFiles = [
    { name: 'photo_01.png', path: validPath },
    { name: 'ghost_image_999.png', path: ghostPath },
    { name: 'photo_02.jpg', path: path.join(fixturesDir, 'photo_02.jpg') },
  ];
  const remaining = await partitionExistingFiles(aliveFiles);
  assert.strictEqual(remaining.length, 2, 'Deleted file is removed from the gallery list');
  assert.ok(remaining.every((file) => file.path !== ghostPath));

  const nextSurvivor = pickSurvivorPath(aliveFiles, remaining.map((file) => file.path), 1, 1);
  assert.strictEqual(nextSurvivor, path.join(fixturesDir, 'photo_02.jpg'));

  const prevSurvivor = pickSurvivorPath(aliveFiles, remaining.map((file) => file.path), 1, -1);
  assert.strictEqual(prevSurvivor, validPath);
  console.log('  ✓ Missing file pruned; next and previous neighbors resolve.');

  // Test 8: Authorized folder prefix must not swallow a sibling directory
  console.log('\nTest 8: Directory boundary check...');
  const inside = path.join(fixturesDir, 'photo_01.png');
  const sibling = fixturesDir + '-private' + path.sep + 'secret.png';
  assert.strictEqual(isPathInsideDirectory(inside, fixturesDir), true);
  assert.strictEqual(isPathInsideDirectory(sibling, fixturesDir), false);
  assert.strictEqual(isPathInsideDirectory(fixturesDir, fixturesDir), true);
  console.log('  ✓ Sibling folder with a shared prefix is rejected.');

  console.log('\n🎉 ALL FILE SYSTEM & ARGV TESTS PASSED SUCCESSFULLY!\n');
}

runTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
