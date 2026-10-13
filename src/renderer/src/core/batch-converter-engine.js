/**
 * Vuno Vision - Batch Converter & Export Engine
 * Step 13 / 2026+: High-Performance Multi-File Batch Processor
 * Supports HEIC, Camera RAW, and Standard Formats with Resizing and EXIF Privacy
 */

export const RAW_EXTENSIONS = new Set([
  '.arw', '.srf', '.sr2', '.cr2', '.cr3', '.crw',
  '.nef', '.nrw', '.dng', '.raf', '.orf', '.rw2', '.pef'
]);

export const HEIC_EXTENSIONS = new Set([
  '.heic', '.heif'
]);

export const STANDARD_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.bmp', '.ico', '.svg', '.tif', '.tiff'
]);

export class BatchConverterEngine {
  /**
   * Determine file category
   * @param {string} filePath 
   * @returns {'raw' | 'heic' | 'standard' | 'other'}
   */
  static getFileCategory(filePath) {
    if (!filePath || typeof filePath !== 'string') return 'other';
    const lastDot = filePath.lastIndexOf('.');
    if (lastDot < 0) return 'other';
    const ext = filePath.slice(lastDot).toLowerCase();

    if (HEIC_EXTENSIONS.has(ext)) return 'heic';
    if (RAW_EXTENSIONS.has(ext)) return 'raw';
    if (STANDARD_EXTENSIONS.has(ext)) return 'standard';
    return 'other';
  }

  /**
   * Filter list of files by category
   * @param {Array<{ path: string, name?: string }>} files 
   * @param {'all' | 'heic' | 'raw' | 'standard'} filterType 
   * @returns {Array<{ path: string, name?: string }>}
   */
  static filterFiles(files, filterType = 'all') {
    if (!Array.isArray(files)) return [];
    if (filterType === 'all') return [...files];

    return files.filter(f => {
      const cat = BatchConverterEngine.getFileCategory(f.path);
      return cat === filterType;
    });
  }

  /**
   * Calculate target dimensions based on source width/height and resize mode
   * @param {number} srcWidth 
   * @param {number} srcHeight 
   * @param {string} resizeMode 
   * @param {number} [customEdge] 
   * @returns {{ width: number, height: number, scale: number }}
   */
  static calculateTargetDimensions(srcWidth, srcHeight, resizeMode = 'original', customEdge = 1920) {
    const W = Math.max(1, Math.round(srcWidth || 1));
    const H = Math.max(1, Math.round(srcHeight || 1));

    if (resizeMode === 'original' || !resizeMode) {
      return { width: W, height: H, scale: 1.0 };
    }

    if (resizeMode === 'scale-75') {
      const scale = 0.75;
      return {
        width: Math.max(1, Math.round(W * scale)),
        height: Math.max(1, Math.round(H * scale)),
        scale,
      };
    }

    if (resizeMode === 'scale-50') {
      const scale = 0.5;
      return {
        width: Math.max(1, Math.round(W * scale)),
        height: Math.max(1, Math.round(H * scale)),
        scale,
      };
    }

    if (resizeMode === 'scale-25') {
      const scale = 0.25;
      return {
        width: Math.max(1, Math.round(W * scale)),
        height: Math.max(1, Math.round(H * scale)),
        scale,
      };
    }

    let targetMaxEdge = 1920;
    if (resizeMode === 'fit-1080') targetMaxEdge = 1920;
    else if (resizeMode === 'fit-1440') targetMaxEdge = 2560;
    else if (resizeMode === 'fit-4k') targetMaxEdge = 3840;
    else if (resizeMode === 'custom-edge') targetMaxEdge = Math.max(100, Math.min(16000, Number(customEdge) || 1920));

    const longEdge = Math.max(W, H);
    if (longEdge <= targetMaxEdge) {
      // Already within bounds, do not upscale
      return { width: W, height: H, scale: 1.0 };
    }

    const scale = targetMaxEdge / longEdge;
    return {
      width: Math.max(1, Math.round(W * scale)),
      height: Math.max(1, Math.round(H * scale)),
      scale,
    };
  }

  /**
   * Generate sanitized target file path and ensure no accidental overwrite
   * @param {string} originalPath 
   * @param {string} outputDir 
   * @param {'jpeg' | 'png' | 'webp'} targetFormat 
   * @param {string} [namingPattern='name'] 
   * @param {{ width?: number, height?: number }} [dims] 
   * @returns {string}
   */
  static generateTargetFilePath(originalPath, outputDir, targetFormat = 'jpeg', namingPattern = 'name', dims = {}) {
    const ext = targetFormat === 'png' ? '.png' : (targetFormat === 'webp' ? '.webp' : '.jpg');

    // Extract original base name
    const lastSlash = Math.max(originalPath.lastIndexOf('/'), originalPath.lastIndexOf('\\'));
    const fullName = lastSlash >= 0 ? originalPath.slice(lastSlash + 1) : originalPath;
    const origDir = lastSlash >= 0 ? originalPath.slice(0, lastSlash) : '';

    const lastDot = fullName.lastIndexOf('.');
    const baseName = lastDot > 0 ? fullName.slice(0, lastDot) : fullName;

    let targetBase = baseName;
    if (namingPattern === 'name_converted') {
      targetBase = `${baseName}_converted`;
    } else if (namingPattern === 'name_dims' && dims.width && dims.height) {
      targetBase = `${baseName}_${dims.width}x${dims.height}`;
    }

    const targetFileName = `${targetBase}${ext}`;
    const cleanOutDir = outputDir.replace(/[\\/]+$/, '');

    // Path separator
    const sep = cleanOutDir.includes('/') ? '/' : '\\';
    let targetPath = `${cleanOutDir}${sep}${targetFileName}`;

    // Overwrite safety: If target path equals original path, force append _converted
    if (targetPath.toLowerCase() === originalPath.toLowerCase()) {
      targetPath = `${cleanOutDir}${sep}${baseName}_converted${ext}`;
    }

    return targetPath;
  }

  /**
   * Process and convert a single item
   * @param {object} params
   * @returns {Promise<{ success: boolean, originalPath: string, targetPath: string, size: number, width: number, height: number, durationMs: number }>}
   */
  static async processItem({
    fileItem,
    targetFormat = 'jpeg',
    quality = 90,
    resizeMode = 'original',
    customEdge = 1920,
    outputDir,
    namingPattern = 'name',
    loader,
    api,
    signal,
  }) {
    const t0 = performance.now();
    const originalPath = fileItem.path;

    if (signal?.aborted) {
      throw new DOMException('İşlem iptal edildi.', 'AbortError');
    }

    // 1. Decode image via loader
    const loaded = await loader.load(originalPath, signal);
    if (!loaded || !loaded.bitmap) {
      throw new Error(`Görsel yüklenemedi: "${originalPath}"`);
    }

    const bitmap = loaded.bitmap;
    let canvas = null;

    try {
      if (signal?.aborted) {
        throw new DOMException('İşlem iptal edildi.', 'AbortError');
      }

      // 2. Calculate target dimensions
      const targetDims = BatchConverterEngine.calculateTargetDimensions(
        loaded.width || bitmap.width,
        loaded.height || bitmap.height,
        resizeMode,
        customEdge
      );

      // 3. Render onto canvas
      canvas = document.createElement('canvas');
      canvas.width = targetDims.width;
      canvas.height = targetDims.height;

      const isTransparent = targetFormat === 'png' || targetFormat === 'webp';
      const ctx = canvas.getContext('2d', {
        alpha: isTransparent,
        willReadFrequently: false,
      });

      if (!ctx) {
        throw new Error('Canvas 2D render context oluşturulamadı.');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (!isTransparent) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetDims.width, targetDims.height);
      } else {
        ctx.clearRect(0, 0, targetDims.width, targetDims.height);
      }

      ctx.drawImage(bitmap, 0, 0, targetDims.width, targetDims.height);

      // 4. Encode to blob
      const mimeType = targetFormat === 'png' ? 'image/png' : (targetFormat === 'webp' ? 'image/webp' : 'image/jpeg');
      const qualityHint = targetFormat === 'png' ? undefined : Math.max(0.01, Math.min(1.0, quality / 100));

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => {
          if (!b) reject(new Error(`${targetFormat.toUpperCase()} kodlama başarısız oldu.`));
          else resolve(b);
        }, mimeType, qualityHint);
      });

      const arrayBuffer = await blob.arrayBuffer();

      // 5. Build target file path
      const targetPath = BatchConverterEngine.generateTargetFilePath(
        originalPath,
        outputDir,
        targetFormat,
        namingPattern,
        targetDims
      );

      // 6. Save via secure IPC
      const saveRes = await api.saveExportedFile({
        filePath: targetPath,
        originalPath,
        buffer: arrayBuffer,
        format: targetFormat,
      });

      if (!saveRes.success) {
        throw new Error(saveRes.error || 'Dosya kaydedilemedi.');
      }

      const durationMs = performance.now() - t0;

      return {
        success: true,
        originalPath,
        targetPath: saveRes.savedPath || targetPath,
        size: saveRes.size || arrayBuffer.byteLength,
        width: targetDims.width,
        height: targetDims.height,
        durationMs,
      };

    } finally {
      // Memory cleanup
      if (bitmap && typeof bitmap.close === 'function') {
        try { bitmap.close(); } catch (_) {}
      }
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }

  /**
   * Execute batch conversion queue
   * @param {object} options 
   * @returns {Promise<{ total: number, successCount: number, failedCount: number, totalBytes: number, totalDurationMs: number, results: Array<object> }>}
   */
  static async convertBatch({
    items,
    targetFormat = 'jpeg',
    quality = 90,
    resizeMode = 'original',
    customEdge = 1920,
    outputDir,
    namingPattern = 'name',
    loader,
    api,
    signal,
    onItemStart,
    onItemComplete,
    onError,
    onProgress,
  }) {
    const total = items.length;
    let successCount = 0;
    let failedCount = 0;
    let totalBytes = 0;
    const results = [];
    const tBatch0 = performance.now();

    for (let i = 0; i < total; i++) {
      if (signal?.aborted) {
        break;
      }

      const item = items[i];
      if (typeof onItemStart === 'function') {
        onItemStart(item, i, total);
      }

      try {
        const res = await BatchConverterEngine.processItem({
          fileItem: item,
          targetFormat,
          quality,
          resizeMode,
          customEdge,
          outputDir,
          namingPattern,
          loader,
          api,
          signal,
        });

        successCount++;
        totalBytes += res.size;
        results.push(res);

        if (typeof onItemComplete === 'function') {
          onItemComplete(item, i, total, res);
        }
      } catch (err) {
        if (err.name === 'AbortError') {
          break;
        }
        failedCount++;
        const failObj = {
          success: false,
          originalPath: item.path,
          error: err.message,
        };
        results.push(failObj);

        if (typeof onError === 'function') {
          onError(item, i, total, err);
        }
      }

      if (typeof onProgress === 'function') {
        const percent = Math.round(((i + 1) / total) * 100);
        const elapsed = performance.now() - tBatch0;
        const avgMsPerItem = elapsed / (i + 1);
        const remainingMs = Math.round(avgMsPerItem * (total - (i + 1)));

        onProgress({
          current: i + 1,
          total,
          percent,
          successCount,
          failedCount,
          totalBytes,
          elapsedMs: elapsed,
          remainingMs,
        });
      }
    }

    const totalDurationMs = performance.now() - tBatch0;

    return {
      total,
      successCount,
      failedCount,
      totalBytes,
      totalDurationMs,
      results,
      aborted: !!signal?.aborted,
    };
  }
}
