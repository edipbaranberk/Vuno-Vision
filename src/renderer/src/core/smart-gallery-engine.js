/**
 * Vuno Vision - Smart Gallery Engine
 * Incremental, staged duplicate & similarity detection pipeline:
 * Stage 1: File discovery & metadata
 * Stage 2: Fast exact duplicate pre-filter (file size + content SHA-256)
 * Stage 3: Low-resolution downscaled feature extraction (32x32 pHash + dHash + Color Histogram + Laplacian Sharpness)
 * Stage 4: Multi-threshold graph clustering into 3 distinct categories:
 *          - Exact Duplicates
 *          - Visual Duplicates (different quality/format/resolution)
 *          - Similar Photos (same scene/burst shot)
 * Stage 5: Best Shot evaluation & recommendation badge
 */

import { SIMILARITY_CONFIG } from './similarity-config.js';
import {
  extractVisualFeatures,
  hammingDistance,
  colorCorrelation,
} from './image-hash.js';
import { BestShotScorer } from './best-shot-scorer.js';
import { SmartGalleryCache } from './smart-gallery-cache.js';

export class SmartGalleryEngine {
  constructor(options = {}) {
    this.cache = options.cache || new SmartGalleryCache();
    this.api = options.api || (typeof window !== 'undefined' ? window.vunoAPI : null);
    this.customDecoder = options.customDecoder || null;

    this.isScanning = false;
    this.isCancelled = false;
    this.abortController = null;

    // Active scan results
    this.exactGroups = [];
    this.visualGroups = [];
    this.similarGroups = [];
    this.allScannedFiles = [];
  }

  /**
   * Cancel ongoing scanning operation
   */
  cancel() {
    this.isCancelled = true;
    if (this.abortController) {
      this.abortController.abort();
    }
  }

  /**
   * Run full incremental scan on a target directory or file list
   * @param {string} dirPath 
   * @param {Array<object>} [providedFiles] 
   * @param {Function} [onProgress] - callback({ phase, scanned, total, exactGroups, visualGroups, similarGroups })
   * @returns {Promise<{ exactGroups: Array, visualGroups: Array, similarGroups: Array, totalFiles: number, durationMs: number }>}
   */
  async scanDirectory(dirPath, providedFiles = null, onProgress = null) {
    const t0 = performance.now();
    this.isScanning = true;
    this.isCancelled = false;
    this.abortController = new AbortController();

    this.exactGroups = [];
    this.visualGroups = [];
    this.similarGroups = [];

    const notify = (data) => {
      if (typeof onProgress === 'function') {
        onProgress({
          exactGroups: this.exactGroups,
          visualGroups: this.visualGroups,
          similarGroups: this.similarGroups,
          ...data,
        });
      }
    };

    try {
      // -------------------------------------------------------------
      // STAGE 1: File Discovery & Metadata
      // -------------------------------------------------------------
      notify({ phase: 'discovery', scanned: 0, total: 0, statusText: 'Klasör dosyaları taranıyor...' });

      let files = providedFiles;
      if (!files && this.api && typeof this.api.scanDirectoryFiles === 'function') {
        const res = await this.api.scanDirectoryFiles(dirPath);
        if (res && res.success && Array.isArray(res.files)) {
          files = res.files;
        } else {
          throw new Error(res?.error || 'Klasör okunamadı.');
        }
      }

      if (!Array.isArray(files) || files.length === 0) {
        this.isScanning = false;
        notify({ phase: 'complete', scanned: 0, total: 0, statusText: 'Klasörde desteklenen görsel bulunamadı.' });
        return { exactGroups: [], visualGroups: [], similarGroups: [], totalFiles: 0, durationMs: 0 };
      }

      const totalFiles = files.length;
      this.allScannedFiles = files;

      // Prune stale cache entries for files that no longer exist
      this.cache.pruneMissing(files.map(f => f.path));

      if (this.isCancelled) throw new Error('Tarama kullanıcı tarafından iptal edildi.');

      // -------------------------------------------------------------
      // STAGE 2: Fast Exact Duplicate Detection (Size Collision + SHA-256)
      // -------------------------------------------------------------
      notify({
        phase: 'exact_hashing',
        scanned: 0,
        total: totalFiles,
        statusText: `Birebir kopyalar aranıyor (0 / ${totalFiles})...`,
      });

      let exactRawGroups = [];
      if (this.api && typeof this.api.findExactDuplicates === 'function') {
        const dupRes = await this.api.findExactDuplicates(files);
        if (dupRes && dupRes.success && Array.isArray(dupRes.groups)) {
          exactRawGroups = dupRes.groups;
        }
      } else {
        // Fallback in-engine exact duplicate detection
        exactRawGroups = await this._findExactDuplicatesInternal(files);
      }

      // Format exact duplicate groups and calculate Best Shot
      const exactFilePathsSet = new Set();
      this.exactGroups = exactRawGroups.map((g, idx) => {
        for (const f of g.files) exactFilePathsSet.add(f.path.toLowerCase());

        const bestShot = BestShotScorer.evaluateGroup(g.files);
        const totalSize = g.files.reduce((sum, f) => sum + (f.size || 0), 0);
        const wastedBytes = (g.size || 0) * (g.files.length - 1);

        return {
          id: `exact_${idx + 1}`,
          type: 'exact',
          categoryTitle: 'Birebir Dosya Kopyaları',
          badgeText: 'Exact Duplicate',
          files: g.files.map((f, fIdx) => ({
            ...f,
            isRecommended: f.path === bestShot.recommendedPath,
            recommendReason: f.path === bestShot.recommendedPath ? bestShot.reason : null,
          })),
          hash: g.hash,
          fileSize: g.size,
          totalGroupSize: totalSize,
          wastedBytes,
          bestShot,
        };
      });

      // Emit incremental results: Exact duplicates are visible immediately!
      notify({
        phase: 'exact_complete',
        scanned: exactFilePathsSet.size,
        total: totalFiles,
        statusText: `${this.exactGroups.length} birebir kopya grubu bulundu. Görsel benzerlik taranıyor...`,
      });

      if (this.isCancelled) throw new Error('Tarama kullanıcı tarafından iptal edildi.');

      // -------------------------------------------------------------
      // STAGE 3: Downscaled Visual Feature Extraction (pHash + dHash + Color)
      // -------------------------------------------------------------
      // To optimize performance, we take:
      // - All files that are NOT in exact duplicate groups, PLUS
      // - Exactly ONE representative from each exact group (since identical bytes have identical visuals).
      const visualCandidates = [];
      const exactRepresentatives = new Set();
      for (const grp of this.exactGroups) {
        if (grp.files.length > 0) {
          exactRepresentatives.add(grp.files[0].path.toLowerCase());
        }
      }

      for (const file of files) {
        const lower = file.path.toLowerCase();
        if (!exactFilePathsSet.has(lower) || exactRepresentatives.has(lower)) {
          visualCandidates.push(file);
        }
      }

      const featureMap = new Map(); // path -> features
      const batchSize = SIMILARITY_CONFIG.batchSize || 16;
      let processedCount = 0;

      for (let i = 0; i < visualCandidates.length; i += batchSize) {
        if (this.isCancelled) throw new Error('Tarama kullanıcı tarafından iptal edildi.');

        const batch = visualCandidates.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (file) => {
            if (this.isCancelled) return;

            // Check Smart Gallery Cache
            const cached = this.cache.get(file.path, file.size, file.mtime);
            if (cached && cached.pHash && cached.histogram) {
              featureMap.set(file.path, {
                file,
                pHash: cached.pHash,
                dHash: cached.dHash,
                histogram: cached.histogram,
                sharpness: cached.sharpness,
                width: cached.width || 0,
                height: cached.height || 0,
                hasExif: cached.hasExif,
              });
              return;
            }

            // Cache MISS: Extract features via downscaled 32x32 representation
            try {
              const features = await this._extractFeaturesForFile(file);
              if (features) {
                featureMap.set(file.path, {
                  file,
                  ...features,
                });
                // Update cache
                this.cache.set(file.path, {
                  size: file.size,
                  mtime: file.mtime,
                  ...features,
                });
              }
            } catch (_) {
              // Skip corrupt or unreadable image
            }
          })
        );

        processedCount += batch.length;
        notify({
          phase: 'visual_hashing',
          scanned: processedCount,
          total: visualCandidates.length,
          statusText: `Görsel özellikler analiz ediliyor (${processedCount} / ${visualCandidates.length})...`,
        });

        // Yield to event loop to preserve 60fps renderer responsiveness
        await new Promise((r) => setTimeout(r, 0));
      }

      if (this.isCancelled) throw new Error('Tarama kullanıcı tarafından iptal edildi.');

      // -------------------------------------------------------------
      // STAGE 4: Clustering & Disjoint Sets (Visual Duplicate & Similar Photos)
      // -------------------------------------------------------------
      notify({
        phase: 'clustering',
        scanned: visualCandidates.length,
        total: totalFiles,
        statusText: 'Gruplar oluşturuluyor...',
      });

      const candidateList = Array.from(featureMap.values());
      const numCandidates = candidateList.length;

      // Disjoint set for visual duplicates
      const visualDS = new DisjointSet(numCandidates);
      // Disjoint set for similar photos
      const similarDS = new DisjointSet(numCandidates);

      const vConfig = SIMILARITY_CONFIG.visualDuplicate;
      const sConfig = SIMILARITY_CONFIG.similarPhoto;

      // Pairwise comparison using fast bitwise Hamming distance + Cosine similarity
      for (let i = 0; i < numCandidates; i++) {
        const itemA = candidateList[i];
        for (let j = i + 1; j < numCandidates; j++) {
          const itemB = candidateList[j];

          const pDist = hammingDistance(itemA.pHash, itemB.pHash);
          const dDist = hammingDistance(itemA.dHash, itemB.dHash);
          const colorSim = colorCorrelation(itemA.histogram, itemB.histogram);

          // Level B: Visual Duplicate check (Tight threshold)
          const isVisualDup =
            pDist <= vConfig.maxHammingDistance &&
            dDist <= vConfig.maxDHashDistance &&
            colorSim >= vConfig.minColorCorrelation;

          if (isVisualDup) {
            visualDS.union(i, j);
            continue; // Already a visual duplicate; do not double-cluster into similar
          }

          // Level C: Similar Photo check (Looser threshold for burst/same scene)
          const isSimilar =
            pDist <= sConfig.maxHammingDistance &&
            dDist <= sConfig.maxDHashDistance &&
            colorSim >= sConfig.minColorCorrelation;

          if (isSimilar) {
            similarDS.union(i, j);
          }
        }
      }

      // Build visual duplicate groups
      const visualRawGroups = visualDS.getGroups();
      this.visualGroups = [];
      let vGroupCounter = 1;

      for (const memberIndices of visualRawGroups.values()) {
        if (memberIndices.length >= 2) {
          const groupFiles = memberIndices.map((idx) => {
            const entry = candidateList[idx];
            return {
              ...entry.file,
              width: entry.width,
              height: entry.height,
              sharpness: entry.sharpness,
              hasExif: entry.hasExif,
            };
          });

          const bestShot = BestShotScorer.evaluateGroup(groupFiles);
          const totalSize = groupFiles.reduce((sum, f) => sum + (f.size || 0), 0);

          this.visualGroups.push({
            id: `visual_${vGroupCounter++}`,
            type: 'visual',
            categoryTitle: 'Görsel Kopya Fotoğraflar',
            badgeText: 'Visual Duplicate',
            files: groupFiles.map((f) => ({
              ...f,
              isRecommended: f.path === bestShot.recommendedPath,
              recommendReason: f.path === bestShot.recommendedPath ? bestShot.reason : null,
            })),
            totalGroupSize: totalSize,
            bestShot,
          });
        }
      }

      // Build similar photo groups (excluding items already in visual duplicate groups)
      const visualMemberPaths = new Set();
      for (const vg of this.visualGroups) {
        for (const f of vg.files) visualMemberPaths.add(f.path.toLowerCase());
      }

      const similarRawGroups = similarDS.getGroups();
      this.similarGroups = [];
      let sGroupCounter = 1;

      for (const memberIndices of similarRawGroups.values()) {
        if (memberIndices.length >= 2) {
          // Filter out files that are already part of visual duplicate groups
          const filteredIndices = memberIndices.filter((idx) => {
            const path = candidateList[idx].file.path.toLowerCase();
            return !visualMemberPaths.has(path);
          });

          if (filteredIndices.length >= 2) {
            const groupFiles = filteredIndices.map((idx) => {
              const entry = candidateList[idx];
              return {
                ...entry.file,
                width: entry.width,
                height: entry.height,
                sharpness: entry.sharpness,
                hasExif: entry.hasExif,
              };
            });

            const bestShot = BestShotScorer.evaluateGroup(groupFiles);
            const totalSize = groupFiles.reduce((sum, f) => sum + (f.size || 0), 0);

            this.similarGroups.push({
              id: `similar_${sGroupCounter++}`,
              type: 'similar',
              categoryTitle: 'Benzer Fotoğraflar',
              badgeText: 'Similar Photo',
              files: groupFiles.map((f) => ({
                ...f,
                isRecommended: f.path === bestShot.recommendedPath,
                recommendReason: f.path === bestShot.recommendedPath ? bestShot.reason : null,
              })),
              totalGroupSize: totalSize,
              bestShot,
            });
          }
        }
      }

      const durationMs = Math.round(performance.now() - t0);
      this.isScanning = false;

      notify({
        phase: 'complete',
        scanned: totalFiles,
        total: totalFiles,
        statusText: `Tarama tamamlandı (${durationMs} ms).`,
      });

      return {
        exactGroups: this.exactGroups,
        visualGroups: this.visualGroups,
        similarGroups: this.similarGroups,
        totalFiles,
        durationMs,
      };

    } catch (err) {
      this.isScanning = false;
      notify({
        phase: 'error',
        scanned: 0,
        total: 0,
        statusText: err.message || 'Tarama hatası.',
      });
      throw err;
    }
  }

  /**
   * Internal exact duplicate detector fallback
   * @param {Array<object>} files 
   */
  async _findExactDuplicatesInternal(files) {
    const sizeMap = new Map();
    for (const f of files) {
      if (!f || !f.size || f.size <= 0) continue;
      let list = sizeMap.get(f.size);
      if (!list) {
        list = [];
        sizeMap.set(f.size, list);
      }
      list.push(f);
    }

    const exactGroups = [];
    for (const [size, candidateList] of sizeMap.entries()) {
      if (candidateList.length >= 2) {
        // In renderer environment, if api.computeSha256 is available:
        const hashMap = new Map();
        for (const file of candidateList) {
          let sha256 = null;
          if (this.api && typeof this.api.computeSha256 === 'function') {
            const hRes = await this.api.computeSha256(file.path);
            if (hRes && hRes.success) sha256 = hRes.sha256;
          }
          if (sha256) {
            let group = hashMap.get(sha256);
            if (!group) {
              group = [];
              hashMap.set(sha256, group);
            }
            group.push({ ...file, sha256 });
          }
        }
        for (const [hash, matchingFiles] of hashMap.entries()) {
          if (matchingFiles.length >= 2) {
            exactGroups.push({ hash, size, files: matchingFiles });
          }
        }
      }
    }
    return exactGroups;
  }

  /**
   * Extract 32x32 visual features for a file using downscaled decode
   * @param {object} file 
   */
  async _extractFeaturesForFile(file) {
    if (typeof this.customDecoder === 'function') {
      return await this.customDecoder(file);
    }

    const safePath = file.path.replace(/\\/g, '/');
    const url = `vuno://file/${encodeURI(safePath)}`;

    const response = await fetch(url, { signal: this.abortController?.signal });
    if (!response.ok) return null;
    const blob = await response.blob();

    let bitmap;
    let fullWidth = 0;
    let fullHeight = 0;
    const ext = (file.ext || '').toLowerCase();

    // Check if HEIC
    if (ext === '.heic' || ext === '.heif') {
      const loader = typeof window !== 'undefined' ? window.__VUNO_LOADER__ : null;
      if (loader) {
        const loaded = await loader.load(file.path, this.abortController?.signal);
        bitmap = loaded.bitmap;
        fullWidth = loaded.width;
        fullHeight = loaded.height;
      }
    } else {
      try {
        // Fast downscaled decode via native Chromium createImageBitmap
        bitmap = await createImageBitmap(blob, {
          resizeWidth: 32,
          resizeHeight: 32,
          resizeQuality: 'low',
          imageOrientation: 'from-image',
        });
        fullWidth = 32;
        fullHeight = 32;
      } catch (_) {
        return null;
      }
    }

    if (!bitmap) return null;

    // Draw to 32x32 canvas
    const canvas = typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(32, 32)
      : document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, 32, 32);
    const imgData = ctx.getImageData(0, 0, 32, 32);

    // Request release of ImageBitmap
    try {
      if (bitmap && typeof bitmap.close === 'function') {
        bitmap.close();
      }
    } catch (_) {}

    const features = extractVisualFeatures(imgData);

    return {
      pHash: features.pHash,
      dHash: features.dHash,
      sharpness: features.sharpness,
      histogram: features.histogram,
      width: fullWidth,
      height: fullHeight,
      hasExif: false,
    };
  }

  /**
   * Safely move a duplicate file to the OS Recycle Bin
   * @param {string} filePath 
   * @returns {Promise<{ success: boolean, trashedPath?: string, error?: string }>}
   */
  async trashFile(filePath) {
    if (!filePath || !this.api || typeof this.api.trashFile !== 'function') {
      return { success: false, error: 'Recycle Bin API kullanılamıyor.' };
    }

    const res = await this.api.trashFile(filePath);
    if (res && res.success) {
      // Invalidate from cache
      this.cache.invalidate(filePath);

      // Remove from active groups in memory
      const targetLower = filePath.toLowerCase();
      const pruneGroup = (grp) => {
        grp.files = grp.files.filter((f) => f.path.toLowerCase() !== targetLower);
        if (grp.files.length >= 2) {
          grp.bestShot = BestShotScorer.evaluateGroup(grp.files);
          for (const f of grp.files) {
            f.isRecommended = f.path === grp.bestShot.recommendedPath;
            f.recommendReason = f.isRecommended ? grp.bestShot.reason : null;
          }
        }
      };

      for (const g of this.exactGroups) pruneGroup(g);
      for (const g of this.visualGroups) pruneGroup(g);
      for (const g of this.similarGroups) pruneGroup(g);

      // Remove groups that now have fewer than 2 files
      this.exactGroups = this.exactGroups.filter((g) => g.files.length >= 2);
      this.visualGroups = this.visualGroups.filter((g) => g.files.length >= 2);
      this.similarGroups = this.similarGroups.filter((g) => g.files.length >= 2);

      return { success: true, trashedPath: filePath };
    }

    return { success: false, error: res?.error || 'Dosya taşınamadı.' };
  }
}

/**
 * Union-Find / Disjoint-Set Data Structure for Graph Clustering
 */
class DisjointSet {
  constructor(size) {
    this.parent = new Int32Array(size);
    for (let i = 0; i < size; i++) this.parent[i] = i;
  }

  find(i) {
    if (this.parent[i] === i) return i;
    this.parent[i] = this.find(this.parent[i]); // Path compression
    return this.parent[i];
  }

  union(i, j) {
    const rootI = this.find(i);
    const rootJ = this.find(j);
    if (rootI !== rootJ) {
      this.parent[rootJ] = rootI;
    }
  }

  getGroups() {
    const groups = new Map();
    for (let i = 0; i < this.parent.length; i++) {
      const root = this.find(i);
      let list = groups.get(root);
      if (!list) {
        list = [];
        groups.set(root, list);
      }
      list.push(i);
    }
    return groups;
  }
}
