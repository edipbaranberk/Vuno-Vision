/**
 * Vuno Vision - Smart Gallery Similarity Configuration
 * Central configuration managing thresholds, clustering rules, and Best Shot weights.
 */

export const SIMILARITY_CONFIG = {
  // Exact Duplicate Rules
  exactDuplicate: {
    type: 'exact_content',
    description: 'Birebir aynı dosya içeriği (SHA-256 byte eşleşmesi)',
  },

  // Visual Duplicate Rules (Same image with different format/quality/resolution/metadata)
  visualDuplicate: {
    maxHammingDistance: 6,      // Maximum 6 bits difference in 64-bit pHash (~91% visual structural identity)
    maxDHashDistance: 6,        // Maximum 6 bits difference in 64-bit dHash
    minColorCorrelation: 0.85,  // Color histogram cosine correlation >= 85%
    description: 'Farklı format/kalite/çözünürlükte kaydedilmiş aynı görsel',
  },

  // Similar Photo Rules (Burst shots, same scene, different angles, minor changes)
  similarPhoto: {
    maxHammingDistance: 14,     // Up to 14 bits difference (~78% structural similarity)
    maxDHashDistance: 14,       // Up to 14 bits difference
    minColorCorrelation: 0.70,  // Color correlation >= 70%
    description: 'Aynı sahnede çekilmiş benzer kompozisyon veya seri çekim fotoğrafları',
  },

  // "Best Shot" Multi-factor Recommendation Weights (Sum = 1.0)
  bestShotWeights: {
    resolution: 0.35,  // Megapixels (width * height)
    sharpness: 0.25,   // High-frequency edge detail / Laplacian variance
    fileSize: 0.20,    // Uncompressed detail indicator within similar resolution
    format: 0.10,      // Format efficiency & fidelity
    metadata: 0.10,    // Camera EXIF metadata richness
  },

  // Format fidelity score table
  formatQualityScore: {
    png: 1.0,
    heic: 0.95,
    heif: 0.95,
    avif: 0.95,
    webp: 0.90,
    jpeg: 0.85,
    jpg: 0.85,
    bmp: 0.75,
    svg: 0.90,
    ico: 0.60,
  },

  // Processing batch limits
  batchSize: 16,               // Number of images processed per async tick to prevent main thread frame drops
  maxCandidateGroupSize: 100,  // Safety cap on cluster size
  thumbnailSampleSize: 32,     // 32x32 luminance grid for pHash (1024 pixels)
};
