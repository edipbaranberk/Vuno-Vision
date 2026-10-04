/**
 * Vuno Vision - High Performance Perceptual Hashing & Visual Metrics Engine
 * Lightweight, 100% local, zero external heavy AI/ML dependencies.
 * Implements:
 * 1. 2D DCT-based pHash (Perceptual Hash, 64-bit)
 * 2. Gradient-based dHash (Difference Hash, 64-bit)
 * 3. 64-Bin Color Distribution Histogram with Cosine Correlation
 * 4. Laplacian Edge Variance for Sharpness Estimation
 * 5. Fast Bitwise Hamming Distance
 */

// Precompute 32x32 1D Cosine Transform lookup table: cos((2x + 1) * u * PI / 64)
const N = 32;
const COS_TABLE = new Float32Array(N * N);
for (let u = 0; u < N; u++) {
  for (let x = 0; x < N; x++) {
    COS_TABLE[u * N + x] = Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N));
  }
}

/**
 * Compute 64-bit pHash using 2D Discrete Cosine Transform on 32x32 grayscale luminance
 * @param {Uint8ClampedArray|Uint8Array} gray32x32 - 1024 grayscale pixels (0-255)
 * @returns {string} 16-character hexadecimal hash (64 bits)
 */
export function computePHash(gray32x32) {
  if (!gray32x32 || gray32x32.length < 1024) {
    return '0000000000000000';
  }

  // Intermediate matrix for separable 2D DCT (32 rows x 8 columns)
  const intermediate = new Float32Array(32 * 8);

  // Step 1: 1D DCT on rows (only for first 8 frequencies u = 0..7)
  for (let y = 0; y < 32; y++) {
    const rowOffset = y * 32;
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      const cosRowOffset = u * 32;
      for (let x = 0; x < 32; x++) {
        sum += gray32x32[rowOffset + x] * COS_TABLE[cosRowOffset + x];
      }
      intermediate[y * 8 + u] = sum;
    }
  }

  // Step 2: 1D DCT on columns (for top-left 8x8 coefficients)
  const dct8x8 = new Float32Array(64);
  for (let v = 0; v < 8; v++) {
    const cosRowOffset = v * 32;
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      for (let y = 0; y < 32; y++) {
        sum += intermediate[y * 8 + u] * COS_TABLE[cosRowOffset + y];
      }
      dct8x8[v * 8 + u] = sum;
    }
  }

  // Step 3: Calculate median of 64 coefficients (excluding DC component [0,0])
  const acValues = new Float32Array(63);
  let acIdx = 0;
  for (let i = 1; i < 64; i++) {
    acValues[acIdx++] = dct8x8[i];
  }
  acValues.sort();
  const median = acValues[31]; // Middle element of 63 sorted items

  // Step 4: Construct 64-bit hash (1 if coefficient > median, else 0)
  let high32 = 0;
  let low32 = 0;

  for (let i = 0; i < 32; i++) {
    if (dct8x8[i] > median) {
      high32 |= (1 << (31 - i));
    }
  }
  for (let i = 32; i < 64; i++) {
    if (dct8x8[i] > median) {
      low32 |= (1 << (63 - i));
    }
  }

  const hexHigh = (high32 >>> 0).toString(16).padStart(8, '0');
  const hexLow = (low32 >>> 0).toString(16).padStart(8, '0');
  return hexHigh + hexLow;
}

/**
 * Compute 64-bit dHash (Difference Hash)
 * Uses 9 columns x 8 rows grayscale image. Compares adjacent pixels: P[x] > P[x+1]
 * @param {Uint8ClampedArray|Uint8Array} gray9x8 - 72 grayscale pixels
 * @returns {string} 16-character hexadecimal hash (64 bits)
 */
export function computeDHash(gray9x8) {
  if (!gray9x8 || gray9x8.length < 72) {
    return '0000000000000000';
  }

  let high32 = 0;
  let low32 = 0;
  let bitIndex = 0;

  for (let row = 0; row < 8; row++) {
    const rowOffset = row * 9;
    for (let col = 0; col < 8; col++) {
      const left = gray9x8[rowOffset + col];
      const right = gray9x8[rowOffset + col + 1];
      const isGreater = left > right ? 1 : 0;

      if (bitIndex < 32) {
        if (isGreater) high32 |= (1 << (31 - bitIndex));
      } else {
        if (isGreater) low32 |= (1 << (63 - bitIndex));
      }
      bitIndex++;
    }
  }

  const hexHigh = (high32 >>> 0).toString(16).padStart(8, '0');
  const hexLow = (low32 >>> 0).toString(16).padStart(8, '0');
  return hexHigh + hexLow;
}

/**
 * Fast bitwise Hamming distance between two 64-bit hex hashes
 * @param {string} hexA 
 * @param {string} hexB 
 * @returns {number} Hamming distance (0 to 64)
 */
export function hammingDistance(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== 16 || hexB.length !== 16) {
    return 64;
  }

  const highA = parseInt(hexA.slice(0, 8), 16) >>> 0;
  const lowA = parseInt(hexA.slice(8, 16), 16) >>> 0;
  const highB = parseInt(hexB.slice(0, 8), 16) >>> 0;
  const lowB = parseInt(hexB.slice(8, 16), 16) >>> 0;

  const diffHigh = (highA ^ highB) >>> 0;
  const diffLow = (lowA ^ lowB) >>> 0;

  return popcount32(diffHigh) + popcount32(diffLow);
}

/**
 * Count set bits in 32-bit integer (Hacker's Delight parallel popcount)
 * @param {number} n 
 * @returns {number}
 */
function popcount32(n) {
  n = n - ((n >>> 1) & 0x55555555);
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return (((n + (n >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24;
}

/**
 * Measure image sharpness using 3x3 Laplacian variance on 32x32 grayscale luminance
 * Blurry images have low edge variance; sharp images have high edge variance.
 * @param {Uint8ClampedArray|Uint8Array} gray32x32 
 * @returns {number} Sharpness score (variance)
 */
export function computeSharpness(gray32x32) {
  if (!gray32x32 || gray32x32.length < 1024) return 0;

  let sum = 0;
  let sumSq = 0;
  let count = 0;

  // 3x3 discrete Laplacian kernel:
  // [ 0,  1,  0 ]
  // [ 1, -4,  1 ]
  // [ 0,  1,  0 ]
  for (let y = 1; y < 31; y++) {
    const row = y * 32;
    for (let x = 1; x < 31; x++) {
      const center = gray32x32[row + x];
      const top = gray32x32[row - 32 + x];
      const bottom = gray32x32[row + 32 + x];
      const left = gray32x32[row + x - 1];
      const right = gray32x32[row + x + 1];

      const lap = (top + bottom + left + right) - (4 * center);
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }

  if (count === 0) return 0;
  const mean = sum / count;
  const variance = (sumSq / count) - (mean * mean);
  return Math.max(0, variance);
}

/**
 * Compute normalized 64-bin RGB color distribution histogram (4 bins per channel)
 * @param {Uint8ClampedArray|Uint8Array} rgba - RGBA pixel data
 * @returns {Float32Array} 64-bin normalized unit vector
 */
export function computeColorHistogram(rgba) {
  const bins = new Float32Array(64);
  const totalPixels = rgba.length / 4;
  if (totalPixels === 0) return bins;

  for (let i = 0; i < rgba.length; i += 4) {
    const rBin = Math.min(3, Math.floor(rgba[i] / 64));
    const gBin = Math.min(3, Math.floor(rgba[i + 1] / 64));
    const bBin = Math.min(3, Math.floor(rgba[i + 2] / 64));
    const binIdx = (rBin * 16) + (gBin * 4) + bBin;
    bins[binIdx]++;
  }

  // Normalize to unit vector for cosine distance
  let normSq = 0;
  for (let i = 0; i < 64; i++) {
    normSq += bins[i] * bins[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < 64; i++) {
      bins[i] /= norm;
    }
  }

  return bins;
}

/**
 * Cosine similarity correlation between two normalized color histograms
 * Range: 0.0 (completely distinct) to 1.0 (identical color distribution)
 * @param {Float32Array|Array<number>} histA 
 * @param {Float32Array|Array<number>} histB 
 * @returns {number}
 */
export function colorCorrelation(histA, histB) {
  if (!histA || !histB || histA.length !== 64 || histB.length !== 64) {
    return 0;
  }
  let dotProduct = 0;
  for (let i = 0; i < 64; i++) {
    dotProduct += histA[i] * histB[i];
  }
  return Math.max(0, Math.min(1, dotProduct));
}

/**
 * Extract grayscale luminance array from RGBA pixels
 * Luminance formula: Y = 0.299*R + 0.587*G + 0.114*B
 * @param {Uint8ClampedArray|Uint8Array} rgba 
 * @returns {Uint8Array}
 */
export function extractGrayscale(rgba) {
  const count = rgba.length / 4;
  const gray = new Uint8Array(count);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j++) {
    gray[j] = Math.round(
      0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
    );
  }
  return gray;
}

/**
 * Convert 32x32 RGBA imageData into complete visual feature descriptor
 * @param {ImageData|{ data: Uint8ClampedArray, width: number, height: number }} imageData32 
 * @returns {{ pHash: string, dHash: string, sharpness: number, histogram: Float32Array }}
 */
export function extractVisualFeatures(imageData32) {
  const gray32 = extractGrayscale(imageData32.data);
  const pHash = computePHash(gray32);
  const sharpness = computeSharpness(gray32);
  const histogram = computeColorHistogram(imageData32.data);

  // Compute 9x8 downsampled representation for dHash
  // Sample 9x8 directly from the 32x32 grid
  const gray9x8 = new Uint8Array(72);
  for (let r = 0; r < 8; r++) {
    const srcY = Math.floor((r * 32) / 8);
    for (let c = 0; c < 9; c++) {
      const srcX = Math.min(31, Math.floor((c * 32) / 9));
      gray9x8[r * 9 + c] = gray32[srcY * 32 + srcX];
    }
  }
  const dHash = computeDHash(gray9x8);

  return {
    pHash,
    dHash,
    sharpness,
    histogram,
  };
}
