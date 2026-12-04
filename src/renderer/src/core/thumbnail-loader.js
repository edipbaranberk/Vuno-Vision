/**
 * Vuno Vision - Low-Cost Thumbnail Decoder Pipeline
 * Generates compact (140-180px) thumbnail bitmaps directly using hardware downsampling.
 * For 4K/8K/48MP images, createImageBitmap(blob, { resizeWidth }) avoids allocating full-size RGBA.
 */

import { toVunoFileUrl } from './vuno-url.js';

export class ThumbnailLoader {
  /**
   * @param {import('./thumbnail-cache.js').ThumbnailCache} cache 
   * @param {import('./image-loader.js').ImageLoader} mainLoader 
   * @param {import('./image-cache.js').ImageCache} mainCache 
   */
  constructor(cache, mainLoader, mainCache) {
    this.cache = cache;
    this.mainLoader = mainLoader;
    this.mainCache = mainCache;

    this.inFlight = new Map();
    this.queue = [];
    this.activeWorkers = 0;
    this.maxConcurrent = 3;
    this.targetWidth = 160; // Standard 160px thumbnail target width
  }

  /**
   * Request a thumbnail for path
   * @param {string} filePath 
   * @returns {Promise<{ bitmap: ImageBitmap, width: number, height: number }>}
   */
  load(filePath) {
    if (!filePath) {
      return Promise.reject(new Error('Geçersiz dosya yolu.'));
    }

    // 1. Check thumbnail cache
    const cached = this.cache.get(filePath);
    if (cached) {
      return Promise.resolve(cached);
    }

    // 2. Check in-flight deduplication
    if (this.inFlight.has(filePath)) {
      return this.inFlight.get(filePath);
    }

    // 3. Queue with concurrency limiter
    const promise = new Promise((resolve, reject) => {
      this.queue.push({ filePath, resolve, reject });
      this.processQueue();
    }).finally(() => {
      this.inFlight.delete(filePath);
    });

    this.inFlight.set(filePath, promise);
    return promise;
  }

  processQueue() {
    while (this.activeWorkers < this.maxConcurrent && this.queue.length > 0) {
      const task = this.queue.shift();
      if (!task) break;

      this.activeWorkers++;
      this._executeTask(task.filePath)
        .then(result => task.resolve(result))
        .catch(err => task.reject(err))
        .finally(() => {
          this.activeWorkers--;
          this.processQueue();
        });
    }
  }

  async _executeTask(filePath) {
    // Optimization: If full image is ALREADY decoded in main ImageCache,
    // downscale from it in 1ms with zero network/disk roundtrip!
    const inMain = this.mainCache?.get(filePath);
    if (inMain && inMain.bitmap) {
      const downscaled = await createImageBitmap(inMain.bitmap, {
        resizeWidth: this.targetWidth,
        resizeQuality: 'medium',
      });
      const result = {
        bitmap: downscaled,
        width: downscaled.width,
        height: downscaled.height,
      };
      this.cache.set(filePath, result);
      return result;
    }

    const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
    const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);

    if (isVideo) {
      const full = await this.mainLoader.load(filePath);
      const downscaled = await createImageBitmap(full.bitmap, {
        resizeWidth: this.targetWidth,
        resizeQuality: 'medium',
      });
      const result = {
        bitmap: downscaled,
        width: downscaled.width,
        height: downscaled.height,
      };
      this.cache.set(filePath, result);
      return result;
    }

    const url = toVunoFileUrl(filePath);

    const res = await fetch(url);
    if (!res.ok) throw new Error(`Thumbnail okunamadı: ${res.status}`);

    const blob = await res.blob();
    const isHeic = ext === '.heic' || ext === '.heif';

    let bitmap = null;

    if (isHeic) {
      // Decode HEIC via existing worker, then downscale
      const full = await this.mainLoader.load(filePath);
      bitmap = await createImageBitmap(full.bitmap, {
        resizeWidth: this.targetWidth,
        resizeQuality: 'medium',
      });
    } else {
      try {
        // Native GPU downscaled decode off-thread
        bitmap = await createImageBitmap(blob, {
          resizeWidth: this.targetWidth,
          resizeQuality: 'medium',
          imageOrientation: 'from-image',
        });
      } catch (err) {
        // Fallback for vector graphics (SVG)
        bitmap = await this._rasterizeSvgThumbnail(blob);
      }
    }

    const result = {
      bitmap,
      width: bitmap.width,
      height: bitmap.height,
    };

    this.cache.set(filePath, result);
    return result;
  }

  _rasterizeSvgThumbnail(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();

      img.onload = async () => {
        URL.revokeObjectURL(url);
        try {
          const downscaled = await createImageBitmap(img, {
            resizeWidth: this.targetWidth,
            resizeQuality: 'medium',
          });
          resolve(downscaled);
        } catch (e) {
          reject(e);
        }
      };

      img.onerror = (e) => {
        URL.revokeObjectURL(url);
        reject(e);
      };

      img.src = url;
    });
  }

  clearQueue() {
    this.queue = [];
  }
}
