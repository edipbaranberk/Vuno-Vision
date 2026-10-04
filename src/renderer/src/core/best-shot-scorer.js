/**
 * Vuno Vision - Best Shot Recommendation Engine
 * Multi-factor recommendation model evaluating:
 * - Resolution (Megapixels)
 * - Visual sharpness / edge detail (Laplacian variance)
 * - File quality / size
 * - Modern format fidelity
 * - EXIF / camera metadata presence
 * 
 * Note: Clearly framed as a helpful suggestion ("★ Önerilen"), never as an absolute truth.
 */

import { SIMILARITY_CONFIG } from './similarity-config.js';

export class BestShotScorer {
  /**
   * Evaluate a group of candidate duplicate or similar photos and recommend the best one
   * @param {Array<{ path: string, name: string, size: number, width?: number, height?: number, ext?: string, sharpness?: number, hasExif?: boolean }>} groupFiles 
   * @returns {{ recommendedPath: string, recommendedIndex: number, score: number, reason: string, details: Map<string, object> }}
   */
  static evaluateGroup(groupFiles) {
    if (!Array.isArray(groupFiles) || groupFiles.length === 0) {
      return { recommendedPath: '', recommendedIndex: -1, score: 0, reason: '', details: new Map() };
    }

    if (groupFiles.length === 1) {
      return {
        recommendedPath: groupFiles[0].path,
        recommendedIndex: 0,
        score: 1.0,
        reason: 'Gruptaki tek fotoğraf',
        details: new Map([[groupFiles[0].path, { totalScore: 1.0 }]]),
      };
    }

    const weights = SIMILARITY_CONFIG.bestShotWeights;
    const formatScores = SIMILARITY_CONFIG.formatQualityScore;

    // Find maxima for group-relative normalization
    let maxPixels = 1;
    let maxSize = 1;
    let maxSharpness = 0.001;

    for (const file of groupFiles) {
      const w = file.width || 1000;
      const h = file.height || 1000;
      const pixels = w * h;
      if (pixels > maxPixels) maxPixels = pixels;

      if ((file.size || 0) > maxSize) maxSize = file.size;
      if ((file.sharpness || 0) > maxSharpness) maxSharpness = file.sharpness;
    }

    let highestScore = -1;
    let recommendedIdx = 0;
    let bestReasons = [];
    const scoreDetails = new Map();

    for (let i = 0; i < groupFiles.length; i++) {
      const file = groupFiles[i];
      const w = file.width || 1000;
      const h = file.height || 1000;
      const pixels = w * h;

      // 1. Resolution score (0.0 to 1.0)
      const resScore = Math.min(1.0, pixels / maxPixels);

      // 2. Sharpness score (0.0 to 1.0)
      const sharpScore = Math.min(1.0, (file.sharpness || 0) / maxSharpness);

      // 3. File size score (0.0 to 1.0)
      const sizeScore = Math.min(1.0, (file.size || 0) / maxSize);

      // 4. Format score
      const cleanExt = (file.ext || '').replace('.', '').toLowerCase();
      const fmtScore = formatScores[cleanExt] !== undefined ? formatScores[cleanExt] : 0.8;

      // 5. Metadata bonus
      const metaScore = file.hasExif ? 1.0 : 0.5;

      const totalScore = 
        (resScore * weights.resolution) +
        (sharpScore * weights.sharpness) +
        (sizeScore * weights.fileSize) +
        (fmtScore * weights.format) +
        (metaScore * weights.metadata);

      const fileDetails = {
        totalScore,
        resolutionScore: resScore,
        sharpnessScore: sharpScore,
        sizeScore,
        formatScore: fmtScore,
        metadataScore: metaScore,
        megapixels: (pixels / 1000000).toFixed(1),
        dimensions: `${w} × ${h}`,
      };
      scoreDetails.set(file.path, fileDetails);

      if (totalScore > highestScore) {
        highestScore = totalScore;
        recommendedIdx = i;

        // Construct descriptive rationale
        const reasons = [];
        if (resScore >= 0.95 && maxPixels > 1000000) {
          reasons.push(`${(pixels / 1000000).toFixed(1)} MP Yüksek Çözünürlük`);
        }
        if (sharpScore >= 0.85) {
          reasons.push('Yüksek Netlik & Detay');
        }
        if (sizeScore >= 0.90) {
          reasons.push('Daha Az Sıkıştırma Kaybı');
        }
        if (file.hasExif) {
          reasons.push('Orijinal EXIF Bilgisi');
        }
        if (fmtScore >= 0.95) {
          reasons.push('Kayıpsız / Modern Format');
        }
        bestReasons = reasons;
      }
    }

    const recommended = groupFiles[recommendedIdx];
    const summaryReason = bestReasons.length > 0 
      ? bestReasons.slice(0, 2).join(' • ')
      : 'En Yüksek Genel Kalite Puanı';

    return {
      recommendedPath: recommended.path,
      recommendedIndex: recommendedIdx,
      score: highestScore,
      reason: summaryReason,
      details: scoreDetails,
    };
  }
}
