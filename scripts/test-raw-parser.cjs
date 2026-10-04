const fs = require('fs');
const path = require('path');
const assert = require('assert');

/**
 * Fast & Safe Camera RAW Embedded Preview Extractor
 */
function extractRawPreviewFromBuffer(buffer, ext) {
  if (!buffer || buffer.length < 100) return null;
  ext = (ext || '').toLowerCase();

  // 1. Specialized Fast-Path: Fujifilm RAF
  if (ext === '.raf' || (buffer[0] === 0x46 && buffer[1] === 0x55 && buffer[2] === 0x4A && buffer[3] === 0x49)) { // 'FUJI'
    if (buffer.length >= 92) {
      const offset = buffer.readUInt32BE(84);
      const length = buffer.readUInt32BE(88);
      if (offset > 0 && length > 1000 && offset + length <= buffer.length) {
        // Verify JPEG magic
        if (buffer[offset] === 0xFF && buffer[offset + 1] === 0xD8) {
          return buffer.subarray(offset, offset + length);
        }
      }
    }
  }

  // 2. TIFF-Based Parser (ARW, CR2, NEF, DNG, ORF, RW2, PEF)
  const isLittleEndian = (buffer[0] === 0x49 && buffer[1] === 0x49); // 'II'
  const isBigEndian = (buffer[0] === 0x4D && buffer[1] === 0x4D);    // 'MM'

  if (isLittleEndian || isBigEndian) {
    const readU16 = (pos) => isLittleEndian ? buffer.readUInt16LE(pos) : buffer.readUInt16BE(pos);
    const readU32 = (pos) => isLittleEndian ? buffer.readUInt32LE(pos) : buffer.readUInt32BE(pos);

    // Look for IFDs and SubIFDs
    let candidates = [];

    function parseIFD(ifdOffset) {
      if (!ifdOffset || ifdOffset + 2 > buffer.length) return;
      const numEntries = readU16(ifdOffset);
      let cur = ifdOffset + 2;

      let jpegOffset = 0;
      let jpegLength = 0;
      let subIfdOffsets = [];

      for (let i = 0; i < numEntries; i++) {
        if (cur + 12 > buffer.length) break;
        const tag = readU16(cur);
        const type = readU16(cur + 2);
        const count = readU32(cur + 4);
        let val = readU32(cur + 8);

        if (tag === 0x0201) { // JPEGInterchangeFormat
          jpegOffset = val;
        } else if (tag === 0x0202) { // JPEGInterchangeFormatLength
          jpegLength = val;
        } else if (tag === 0x0111) { // StripOffsets
          if (count === 1) jpegOffset = val;
        } else if (tag === 0x0117) { // StripByteCounts
          if (count === 1) jpegLength = val;
        } else if (tag === 0x014A) { // SubIFDs
          if (count === 1) {
            subIfdOffsets.push(val);
          } else if (count > 1 && val + count * 4 <= buffer.length) {
            for (let c = 0; c < Math.min(count, 5); c++) {
              subIfdOffsets.push(readU32(val + c * 4));
            }
          }
        }
        cur += 12;
      }

      if (jpegOffset > 0 && jpegLength > 5000 && jpegOffset + jpegLength <= buffer.length) {
        if (buffer[jpegOffset] === 0xFF && buffer[jpegOffset + 1] === 0xD8) {
          candidates.push({ offset: jpegOffset, length: jpegLength });
        }
      }

      // Parse SubIFDs
      for (const subOffset of subIfdOffsets) {
        parseIFD(subOffset);
      }
    }

    try {
      const ifd0 = readU32(4);
      parseIFD(ifd0);
    } catch (_) {}

    if (candidates.length > 0) {
      // Pick the largest candidate (full-resolution preview)
      candidates.sort((a, b) => b.length - a.length);
      const best = candidates[0];
      return buffer.subarray(best.offset, best.offset + best.length);
    }
  }

  // 3. Fast Universal JPEG Stream Scanner (CR3, DNG, or custom RAWs)
  // Scans for valid JPEG SOF/SOI markers with length >= 5000 bytes
  let largestJpeg = null;
  let maxLen = 0;

  for (let i = 0; i < buffer.length - 4; i++) {
    // Check for JPEG SOI (FF D8) followed by marker (FF E0, FF E1, FF DB, FF C4, etc.)
    if (buffer[i] === 0xFF && buffer[i + 1] === 0xD8 && buffer[i + 2] === 0xFF) {
      const start = i;
      // Find matching EOI (FF D9)
      // Look forward up to 30MB
      const maxSearch = Math.min(buffer.length, start + 35 * 1024 * 1024);
      let end = -1;

      for (let j = start + 1000; j < maxSearch - 1; j++) {
        if (buffer[j] === 0xFF && buffer[j + 1] === 0xD9) {
          end = j + 2;
          // Check if this is the final EOI
          if (j + 2 < buffer.length && buffer[j + 2] !== 0xFF) {
            break;
          }
        }
      }

      if (end > start) {
        const len = end - start;
        if (len > maxLen && len > 5000) {
          maxLen = len;
          largestJpeg = buffer.subarray(start, end);
        }
        i = end;
      }
    }
  }

  return largestJpeg;
}

console.log('Testing RAW parser logic...');

// Test 1: Synthetic Fuji RAF
const mockFuji = Buffer.alloc(20000);
mockFuji.write('FUJIFILMCCD-RAW ', 0);
mockFuji.writeUInt32BE(1000, 84); // offset
mockFuji.writeUInt32BE(8000, 88); // length
// Place JPEG magic at offset 1000
mockFuji[1000] = 0xFF;
mockFuji[1001] = 0xD8;
mockFuji[1002] = 0xFF;
mockFuji[8998] = 0xFF;
mockFuji[8999] = 0xD9;

const fujiResult = extractRawPreviewFromBuffer(mockFuji, '.raf');
assert.ok(fujiResult, 'Fuji RAF preview must be extracted');
assert.strictEqual(fujiResult.length, 8000, 'Fuji RAF length must match');
console.log('  ✓ Fuji RAF extraction verified: 8000 bytes');

// Test 2: Synthetic TIFF/ARW/CR2
const mockTiff = Buffer.alloc(30000);
// 'II' + 42
mockTiff[0] = 0x49; mockTiff[1] = 0x49;
mockTiff[2] = 0x2A; mockTiff[3] = 0x00;
mockTiff.writeUInt32LE(8, 4); // IFD0 at offset 8

// IFD0 has 1 entry: tag 0x0201 (JPEGInterchangeFormat)
mockTiff.writeUInt16LE(2, 8); // 2 entries
// Entry 1: tag 0x0201
mockTiff.writeUInt16LE(0x0201, 10);
mockTiff.writeUInt16LE(4, 12); // LONG
mockTiff.writeUInt32LE(1, 14); // count
mockTiff.writeUInt32LE(2000, 18); // offset = 2000
// Entry 2: tag 0x0202
mockTiff.writeUInt16LE(0x0202, 22);
mockTiff.writeUInt16LE(4, 24); // LONG
mockTiff.writeUInt32LE(1, 26); // count
mockTiff.writeUInt32LE(15000, 30); // length = 15000

// Place JPEG at offset 2000
mockTiff[2000] = 0xFF;
mockTiff[2001] = 0xD8;
mockTiff[2002] = 0xFF;
mockTiff[16998] = 0xFF;
mockTiff[16999] = 0xD9;

const tiffResult = extractRawPreviewFromBuffer(mockTiff, '.arw');
assert.ok(tiffResult, 'TIFF/ARW preview must be extracted');
assert.strictEqual(tiffResult.length, 15000, 'TIFF/ARW length must match');
console.log('  ✓ TIFF/ARW/CR2/NEF/DNG extraction verified: 15000 bytes');

// Test 3: Synthetic CR3 (MP4 container with stream search)
const mockCr3 = Buffer.alloc(25000);
mockCr3.writeUInt32BE(24, 0);
mockCr3.write('ftypcrx ', 4);
// JPEG at offset 5000
mockCr3[5000] = 0xFF; mockCr3[5001] = 0xD8; mockCr3[5002] = 0xFF; mockCr3[5003] = 0xE1;
mockCr3[22000] = 0xFF; mockCr3[22001] = 0xD9;

const cr3Result = extractRawPreviewFromBuffer(mockCr3, '.cr3');
assert.ok(cr3Result, 'CR3 preview must be extracted');
assert.strictEqual(cr3Result.length, 17002, 'CR3 length must match');
console.log('  ✓ Canon CR3 MP4 stream extraction verified: 17002 bytes');

console.log('\n🎉 ALL RAW PARSER PROTOTYPE TESTS PASSED!\n');
