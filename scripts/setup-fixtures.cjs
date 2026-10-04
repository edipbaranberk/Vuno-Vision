const fs = require('fs');
const path = require('path');

const fixturesDir = path.resolve(__dirname, '../test-fixtures');
if (!fs.existsSync(fixturesDir)) {
  fs.mkdirSync(fixturesDir, { recursive: true });
}

// 1x1 PNG
const pngBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync(path.join(fixturesDir, 'photo_01.png'), pngBuffer);

// 1x1 JPEG
const jpgBuffer = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
fs.writeFileSync(path.join(fixturesDir, 'photo_02.jpg'), jpgBuffer);

// Natural sort test file: photo_10.jpg
fs.writeFileSync(path.join(fixturesDir, 'photo_10.jpg'), jpgBuffer);

// Mock HEIC file
fs.writeFileSync(path.join(fixturesDir, 'camera_test.heic'), Buffer.from('ftypheicmockheicdataforvunotesting'));

// Unsupported file
fs.writeFileSync(path.join(fixturesDir, 'notes.txt'), 'This is a text document, not an image.');

console.log('Fixtures created successfully in:', fixturesDir);
