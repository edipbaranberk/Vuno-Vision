/**
 * Vuno Vision - Camera RAW Decoder & Embedded Preview Engine
 * High-performance, zero-latency extraction of in-camera processed JPEG previews
 * for Sony (.ARW), Canon (.CR2, .CR3), Nikon (.NEF, .NRW), Adobe (.DNG),
 * Fujifilm (.RAF), Olympus (.ORF), Panasonic (.RW2), and Pentax (.PEF).
 */

const fs = require('fs');
const path = require('path');
const exifr = require('exifr');

const RAW_EXTENSIONS = new Set([
  '.arw',
  '.srf',
  '.sr2',
  '.cr2',
  '.cr3',
  '.crw',
  '.nef',
  '.nrw',
  '.dng',
  '.raf',
  '.orf',
  '.rw2',
  '.pef',
]);

// In-memory LRU cache for extracted previews (max 30 recent RAW previews)
const rawPreviewCache = new Map();
const MAX_RAW_CACHE_SIZE = 30;

/**
 * Check if a file extension is a supported Camera RAW format
 * @param {string} ext 
 * @returns {boolean}
 */
function isRawExtension(ext) {
  if (!ext || typeof ext !== 'string') return false;
  return RAW_EXTENSIONS.has(ext.toLowerCase());
}

/**
 * Extract embedded JPEG preview from buffer
 * @param {Buffer} buffer 
 * @param {string} ext 
 * @returns {Buffer | null}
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
        if (buffer[offset] === 0xFF && buffer[offset + 1] === 0xD8) {
          return buffer.subarray(offset, offset + length);
        }
      }
    }
  }

  // 2. TIFF-Based Parser (Sony ARW, Canon CR2, Nikon NEF, Adobe DNG, Olympus ORF, Panasonic RW2, Pentax PEF)
  const isLittleEndian = (buffer[0] === 0x49 && buffer[1] === 0x49); // 'II'
  const isBigEndian = (buffer[0] === 0x4D && buffer[1] === 0x4D);    // 'MM'

  if (isLittleEndian || isBigEndian) {
    const readU16 = (pos) => isLittleEndian ? buffer.readUInt16LE(pos) : buffer.readUInt16BE(pos);
    const readU32 = (pos) => isLittleEndian ? buffer.readUInt32LE(pos) : buffer.readUInt32BE(pos);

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

      for (const subOffset of subIfdOffsets) {
        parseIFD(subOffset);
      }
    }

    try {
      const ifd0 = readU32(4);
      parseIFD(ifd0);
    } catch (_) {}

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.length - a.length);
      const best = candidates[0];
      return buffer.subarray(best.offset, best.offset + best.length);
    }
  }

  // 3. Fast Universal JPEG Stream Scanner (Canon CR3 MP4 container, DNG, or custom RAWs)
  let largestJpeg = null;
  let maxLen = 0;

  for (let i = 0; i < buffer.length - 4; i++) {
    if (buffer[i] === 0xFF && buffer[i + 1] === 0xD8 && buffer[i + 2] === 0xFF) {
      const start = i;
      const maxSearch = Math.min(buffer.length, start + 35 * 1024 * 1024);
      let end = -1;

      for (let j = start + 1000; j < maxSearch - 1; j++) {
        if (buffer[j] === 0xFF && buffer[j + 1] === 0xD9) {
          end = j + 2;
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

/**
 * Extract embedded JPEG preview from a RAW file on disk with caching
 * @param {string} filePath Absolute file path
 * @returns {Promise<Buffer>}
 */
async function extractRawPreview(filePath) {
  const stat = fs.statSync(filePath);
  const cacheKey = `${filePath}:${stat.mtimeMs}:${stat.size}`;

  if (rawPreviewCache.has(cacheKey)) {
    return rawPreviewCache.get(cacheKey);
  }

  const ext = path.extname(filePath).toLowerCase();
  const fileBuffer = fs.readFileSync(filePath);

  // 1. Try our specialized zero-latency parser
  let preview = extractRawPreviewFromBuffer(fileBuffer, ext);

  // 2. Fallback to exifr.thumbnail() if specialized parser didn't find one
  if (!preview) {
    try {
      const thumb = await exifr.thumbnail(fileBuffer);
      if (thumb && thumb.length > 1000) {
        preview = Buffer.from(thumb);
      }
    } catch (_) {}
  }

  if (!preview || preview.length === 0) {
    throw new Error(`Kamera RAW önizlemesi bulunamadı veya çözümlenemedi: ${path.basename(filePath)}`);
  }

  // Manage cache
  if (rawPreviewCache.size >= MAX_RAW_CACHE_SIZE) {
    const oldest = rawPreviewCache.keys().next().value;
    rawPreviewCache.delete(oldest);
  }
  rawPreviewCache.set(cacheKey, preview);

  return preview;
}

module.exports = {
  RAW_EXTENSIONS,
  isRawExtension,
  extractRawPreview,
  extractRawPreviewFromBuffer,
  rawPreviewCache,
};
