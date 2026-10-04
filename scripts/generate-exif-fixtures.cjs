/**
 * Generate rich test fixtures for EXIF and Color Picker tests
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const fixturesDir = path.join(__dirname, '..', 'test-fixtures');

// 1. Build color_swatch.png (200x200 4-quadrant PNG)
// Top-Left: Red #FF0000 (R:255, G:0, B:0)
// Top-Right: Green #00FF00 (R:0, G:255, B:0)
// Bottom-Left: Blue #0000FF (R:0, G:0, B:255)
// Bottom-Right: Purple #7853D6 (R:120, G:83, B:214)
function generateColorSwatchPng() {
  const width = 200;
  const height = 200;
  const rawRows = [];

  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 4);
    row[0] = 0; // Filter: None
    for (let x = 0; x < width; x++) {
      const offset = 1 + x * 4;
      if (x < 100 && y < 100) {
        // Red
        row[offset] = 255;
        row[offset + 1] = 0;
        row[offset + 2] = 0;
        row[offset + 3] = 255;
      } else if (x >= 100 && y < 100) {
        // Green
        row[offset] = 0;
        row[offset + 1] = 255;
        row[offset + 2] = 0;
        row[offset + 3] = 255;
      } else if (x < 100 && y >= 100) {
        // Blue
        row[offset] = 0;
        row[offset + 1] = 0;
        row[offset + 2] = 255;
        row[offset + 3] = 255;
      } else {
        // Purple #7853D6 (120, 83, 214)
        row[offset] = 120;
        row[offset + 1] = 83;
        row[offset + 2] = 214;
        row[offset + 3] = 255;
      }
    }
    rawRows.push(row);
  }

  const rawData = Buffer.concat(rawRows);
  const compressed = zlib.deflateSync(rawData);

  function createChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    const crc = crc32(Buffer.concat([typeBuf, data]));
    crcBuf.writeUInt32BE(crc >>> 0, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  function crc32(buf) {
    let c = -1;
    for (let i = 0; i < buf.length; i++) {
      c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xFF];
    }
    return (c ^ (-1)) >>> 0;
  }

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c;
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // Bit depth
  ihdr[9] = 6; // Color type: RGBA
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace

  const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = createChunk('IHDR', ihdr);
  const idatChunk = createChunk('IDAT', compressed);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  const pngBuffer = Buffer.concat([pngHeader, ihdrChunk, idatChunk, iendChunk]);
  fs.writeFileSync(path.join(fixturesDir, 'color_swatch.png'), pngBuffer);
  console.log('✓ Generated color_swatch.png (200x200)');
}

// 2. Build exif_sample.jpg with rich EXIF and GPS
function generateExifSampleJpg() {
  // Little-Endian TIFF builder
  const tiffParts = [];
  let currentOffset = 8; // TIFF header is 8 bytes

  // Helper to pack tag
  function makeTag(tag, type, count, valOrOffset) {
    const buf = Buffer.alloc(12);
    buf.writeUInt16LE(tag, 0);
    buf.writeUInt16LE(type, 2);
    buf.writeUInt32LE(count, 4);
    buf.writeUInt32LE(valOrOffset, 8);
    return buf;
  }

  // Values buffer that sits after IFDs
  const dataPool = [];
  function addData(buf) {
    const offset = currentOffset;
    dataPool.push(buf);
    currentOffset += buf.length;
    return offset;
  }

  // Strings
  const makeStr = Buffer.from('Sony\0', 'ascii');
  const modelStr = Buffer.from('ILCE-7M4\0', 'ascii');
  const dateStr = Buffer.from('2026:10:04 10:15:30\0', 'ascii');
  const lensStr = Buffer.from('FE 50mm F1.2 GM\0', 'ascii');

  // Rationals: [numerator, denominator]
  function makeRational(num, den) {
    const b = Buffer.alloc(8);
    b.writeUInt32LE(num, 0);
    b.writeUInt32LE(den, 4);
    return b;
  }

  // ExposureTime: 1/250
  const expBuf = makeRational(1, 250);
  // FNumber: 2.8 (28/10)
  const fnBuf = makeRational(28, 10);
  // FocalLength: 50/1
  const flBuf = makeRational(50, 1);

  // GPS Coordinates: 41°0'36" N, 28°58'48" E
  const gpsLat = Buffer.concat([makeRational(41, 1), makeRational(0, 1), makeRational(36, 1)]);
  const gpsLon = Buffer.concat([makeRational(28, 1), makeRational(58, 1), makeRational(48, 1)]);

  // Pre-calculate data offsets
  // IFD0: 5 tags: Make, Model, Orientation, ExifIFD pointer, GPSIFD pointer
  // size = 2 + 5 * 12 + 4 = 66 bytes
  const ifd0Size = 2 + 5 * 12 + 4;
  // ExifIFD: 6 tags: DateTimeOriginal, ISO, ExposureTime, FNumber, FocalLength, LensModel
  // size = 2 + 6 * 12 + 4 = 78 bytes
  const exifIfdSize = 2 + 6 * 12 + 4;
  // GPSIFD: 4 tags: LatRef, Lat, LonRef, Lon
  // size = 2 + 4 * 12 + 4 = 54 bytes
  const gpsIfdSize = 2 + 4 * 12 + 4;

  const ifd0Offset = 8;
  const exifIfdOffset = ifd0Offset + ifd0Size;
  const gpsIfdOffset = exifIfdOffset + exifIfdSize;
  currentOffset = gpsIfdOffset + gpsIfdSize;

  // Add data items to pool and get their exact offsets
  const offMake = addData(makeStr);
  const offModel = addData(modelStr);
  const offDate = addData(dateStr);
  const offLens = addData(lensStr);
  const offExp = addData(expBuf);
  const offFn = addData(fnBuf);
  const offFl = addData(flBuf);
  const offGpsLat = addData(gpsLat);
  const offGpsLon = addData(gpsLon);

  // Construct IFD0
  const ifd0Buf = Buffer.alloc(ifd0Size);
  ifd0Buf.writeUInt16LE(5, 0); // 5 tags
  let pos = 2;
  // Tag 0x010F: Make (ASCII, 5 bytes)
  makeTag(0x010F, 2, makeStr.length, offMake).copy(ifd0Buf, pos); pos += 12;
  // Tag 0x0110: Model (ASCII, 9 bytes)
  makeTag(0x0110, 2, modelStr.length, offModel).copy(ifd0Buf, pos); pos += 12;
  // Tag 0x0112: Orientation (SHORT, 1 = normal)
  makeTag(0x0112, 3, 1, 1).copy(ifd0Buf, pos); pos += 12;
  // Tag 0x8769: ExifIFD pointer
  makeTag(0x8769, 4, 1, exifIfdOffset).copy(ifd0Buf, pos); pos += 12;
  // Tag 0x8825: GPSIFD pointer
  makeTag(0x8825, 4, 1, gpsIfdOffset).copy(ifd0Buf, pos); pos += 12;
  ifd0Buf.writeUInt32LE(0, pos); // next IFD = 0

  // Construct ExifIFD
  const exifIfdBuf = Buffer.alloc(exifIfdSize);
  exifIfdBuf.writeUInt16LE(6, 0); // 6 tags
  pos = 2;
  // Tag 0x829A: ExposureTime (RATIONAL)
  makeTag(0x829A, 5, 1, offExp).copy(exifIfdBuf, pos); pos += 12;
  // Tag 0x829D: FNumber (RATIONAL)
  makeTag(0x829D, 5, 1, offFn).copy(exifIfdBuf, pos); pos += 12;
  // Tag 0x8827: ISO (SHORT, 100)
  makeTag(0x8827, 3, 1, 100).copy(exifIfdBuf, pos); pos += 12;
  // Tag 0x9003: DateTimeOriginal (ASCII, 20 bytes)
  makeTag(0x9003, 2, dateStr.length, offDate).copy(exifIfdBuf, pos); pos += 12;
  // Tag 0x920A: FocalLength (RATIONAL, 50mm)
  makeTag(0x920A, 5, 1, offFl).copy(exifIfdBuf, pos); pos += 12;
  // Tag 0xA434: LensModel (ASCII, 16 bytes)
  makeTag(0xA434, 2, lensStr.length, offLens).copy(exifIfdBuf, pos); pos += 12;
  exifIfdBuf.writeUInt32LE(0, pos);

  // Construct GPSIFD
  const gpsIfdBuf = Buffer.alloc(gpsIfdSize);
  gpsIfdBuf.writeUInt16LE(4, 0); // 4 tags
  pos = 2;
  // 0x0001: GPSLatitudeRef ('N')
  makeTag(0x0001, 2, 2, Buffer.from('N\0\0\0').readUInt32LE(0)).copy(gpsIfdBuf, pos); pos += 12;
  // 0x0002: GPSLatitude (3 RATIONALs)
  makeTag(0x0002, 5, 3, offGpsLat).copy(gpsIfdBuf, pos); pos += 12;
  // 0x0003: GPSLongitudeRef ('E')
  makeTag(0x0003, 2, 2, Buffer.from('E\0\0\0').readUInt32LE(0)).copy(gpsIfdBuf, pos); pos += 12;
  // 0x0004: GPSLongitude (3 RATIONALs)
  makeTag(0x0004, 5, 3, offGpsLon).copy(gpsIfdBuf, pos); pos += 12;
  gpsIfdBuf.writeUInt32LE(0, pos);

  // TIFF Header: 'II' (0x4949), 42 (0x002A), offset 8
  const tiffHeader = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00]);
  const tiffPayload = Buffer.concat([tiffHeader, ifd0Buf, exifIfdBuf, gpsIfdBuf, ...dataPool]);

  // Wrap in JPEG APP1 segment: 0xFF 0xE1 [length 2B] 'Exif\0\0' [tiffPayload]
  const exifHeader = Buffer.from('Exif\0\0', 'ascii');
  const app1Length = 2 + exifHeader.length + tiffPayload.length;
  const app1Marker = Buffer.alloc(4);
  app1Marker[0] = 0xFF;
  app1Marker[1] = 0xE1;
  app1Marker.writeUInt16BE(app1Length, 2);

  const app1Segment = Buffer.concat([app1Marker, exifHeader, tiffPayload]);

  // Read existing photo_02.jpg to wrap with valid JPEG scan data
  const rawJpg = fs.readFileSync(path.join(fixturesDir, 'photo_02.jpg'));
  // Insert APP1 right after SOI (0xFF 0xD8)
  const fullJpg = Buffer.concat([rawJpg.slice(0, 2), app1Segment, rawJpg.slice(2)]);
  fs.writeFileSync(path.join(fixturesDir, 'exif_sample.jpg'), fullJpg);
  console.log('✓ Generated exif_sample.jpg with Sony ILCE-7M4 EXIF + GPS');

  // Also build corrupt EXIF: truncated APP1 header
  const corruptApp1 = Buffer.from([0xFF, 0xE1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0xFF, 0xFF, 0x00]);
  const corruptJpg = Buffer.concat([rawJpg.slice(0, 2), corruptApp1, rawJpg.slice(2)]);
  fs.writeFileSync(path.join(fixturesDir, 'exif_corrupt.jpg'), corruptJpg);
  console.log('✓ Generated exif_corrupt.jpg');
}

generateColorSwatchPng();
generateExifSampleJpg();
