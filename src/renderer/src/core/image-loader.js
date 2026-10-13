/**
 * Vuno Vision - Image Loader Pipeline
 * High-performance format router:
 *   - Native formats (JPG, PNG, WebP, AVIF, BMP, ICO) -> createImageBitmap()
 *   - Vector graphics (SVG) -> HTMLImageElement fallback -> createImageBitmap()
 *   - Apple HEIC/HEIF -> Dedicated libheif WASM Web Worker
 */

import HeicWorker from '../workers/heic-worker.js?worker';

export class ImageLoader {
  constructor() {
    // In-flight decode deduplication: path -> Promise
    this.inFlight = new Map();

    // Lazy-loaded HEIC Worker instance
    this.heicWorker = null;
    this.heicReqId = 0;
    this.pendingHeicRequests = new Map(); // id -> callback
  }

  /**
   * Lazily initialize the HEIC Web Worker on first use
   */
  _getHeicWorker() {
    if (!this.heicWorker) {
      this.heicWorker = new HeicWorker();
      this.heicWorker.onmessage = (event) => {
        const { id, ...data } = event.data;
        const callback = this.pendingHeicRequests.get(id);
        if (callback) {
          this.pendingHeicRequests.delete(id);
          callback(data);
        }
      };
      this.heicWorker.onerror = (err) => {
        console.error('HEIC Worker fatal error:', err);
      };
    }
    return this.heicWorker;
  }

  /**
   * Load and decode an image from path
   * @param {string} filePath 
   * @param {AbortSignal} [signal] 
   * @returns {Promise<{ bitmap: ImageBitmap, width: number, height: number, path: string, isHeic?: boolean }>}
   */
  load(filePath, signal) {
    if (!filePath) {
      return Promise.reject(new Error('Geçersiz dosya yolu.'));
    }

    // Deduplicate in-flight requests for the same path
    if (this.inFlight.has(filePath)) {
      return this.inFlight.get(filePath);
    }

    const decodePromise = this._executeLoad(filePath, signal).finally(() => {
      this.inFlight.delete(filePath);
    });

    this.inFlight.set(filePath, decodePromise);
    return decodePromise;
  }

  /**
   * Internal decode router
   * @param {string} filePath 
   * @param {AbortSignal} [signal] 
   */
  async _executeLoad(filePath, signal) {
    const safePath = filePath.replace(/\\/g, '/');
    const url = `vuno://file/${encodeURI(safePath)}`;

    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`Dosya okunamadı (${response.status}: ${response.statusText})`);
    }

    const blob = await response.blob();
    if (signal?.aborted) {
      throw new DOMException('Yükleme iptal edildi', 'AbortError');
    }

    const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
    const isHeic = ext === '.heic' || ext === '.heif';
    const isRaw = ['.arw', '.srf', '.sr2', '.cr2', '.cr3', '.crw', '.nef', '.nrw', '.dng', '.raf', '.orf', '.rw2', '.pef'].includes(ext);

    // Route 1: Apple HEIC/HEIF via dedicated Web Worker
    if (isHeic) {
      return await this._loadViaHeicWorker(blob, filePath, signal);
    }

    // Route 1.5: Animated GIF / WebP / APNG via WebCodecs ImageDecoder
    if (typeof ImageDecoder !== 'undefined' && (ext === '.gif' || ext === '.webp' || ext === '.apng')) {
      try {
        const mimeType = ext === '.gif' ? 'image/gif' : (ext === '.webp' ? 'image/webp' : 'image/png');
        const decoder = new ImageDecoder({ data: blob.stream(), type: mimeType });
        await decoder.tracks.ready;
        const track = decoder.tracks.selectedTrack;

        if (track && track.animated && track.frameCount > 1) {
          const frameCount = track.frameCount;
          const frames = [];

          for (let i = 0; i < frameCount; i++) {
            if (signal?.aborted) throw new DOMException('Yükleme iptal edildi', 'AbortError');
            const result = await decoder.decode({ frameIndex: i });
            const bmp = await createImageBitmap(result.image);
            const durationMs = Math.max(20, Math.round((result.image.duration || 100000) / 1000));
            result.image.close();
            frames.push({
              bitmap: bmp,
              duration: durationMs,
            });
          }

          return {
            bitmap: frames[0].bitmap,
            width: frames[0].bitmap.width,
            height: frames[0].bitmap.height,
            path: filePath,
            isHeic: false,
            isRaw: false,
            format: ext.replace('.', ''),
            isAnimated: true,
            frames,
            frameCount,
          };
        }
      } catch (animErr) {
        console.warn('Animated ImageDecoder fallback to standard bitmap:', animErr);
      }
    }

    // Route 2: Native formats & Camera RAW embedded previews
    try {
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: 'from-image',
      });

      return {
        bitmap,
        width: bitmap.width,
        height: bitmap.height,
        path: filePath,
        isHeic: false,
        isRaw,
        format: ext.replace('.', ''),
      };
    } catch (err) {
      // Route 3: Vector graphics (SVG) or atypical headers fallback
      return await this._loadViaImageElement(blob, filePath, signal);
    }
  }

  /**
   * Decode HEIC/HEIF in background worker without blocking renderer thread
   * @param {Blob} blob 
   * @param {string} filePath 
   * @param {AbortSignal} [signal] 
   */
  async _loadViaHeicWorker(blob, filePath, signal) {
    if (signal?.aborted) {
      throw new DOMException('Yükleme iptal edildi', 'AbortError');
    }

    const worker = this._getHeicWorker();
    const buffer = await blob.arrayBuffer();

    if (signal?.aborted) {
      throw new DOMException('Yükleme iptal edildi', 'AbortError');
    }

    const id = ++this.heicReqId;

    return new Promise((resolve, reject) => {
      const abortHandler = () => {
        this.pendingHeicRequests.delete(id);
        reject(new DOMException('Yükleme iptal edildi', 'AbortError'));
      };

      if (signal) {
        signal.addEventListener('abort', abortHandler, { once: true });
      }

      this.pendingHeicRequests.set(id, async (response) => {
        if (signal) {
          signal.removeEventListener('abort', abortHandler);
        }

        if (!response.success) {
          return reject(new Error(response.error || 'HEIC görseli çözülemedi.'));
        }

        try {
          const { width, height, data } = response;
          const imageData = new ImageData(data, width, height);
          const bitmap = await createImageBitmap(imageData);

          resolve({
            bitmap,
            width,
            height,
            path: filePath,
            isHeic: true,
          });
        } catch (err) {
          reject(err);
        }
      });

      // Transfer ArrayBuffer to worker with Zero-Copy
      worker.postMessage({ id, buffer }, [buffer]);
    });
  }

  /**
   * Fallback for vector graphics (SVG) or atypical headers
   * @param {Blob} blob 
   * @param {string} filePath 
   * @param {AbortSignal} [signal] 
   */
  _loadViaImageElement(blob, filePath, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        return reject(new DOMException('Yükleme iptal edildi', 'AbortError'));
      }

      const objectUrl = URL.createObjectURL(blob);
      const img = new Image();

      const cleanup = () => {
        URL.revokeObjectURL(objectUrl);
      };

      if (signal) {
        signal.addEventListener('abort', () => {
          cleanup();
          reject(new DOMException('Yükleme iptal edildi', 'AbortError'));
        }, { once: true });
      }

      img.onload = async () => {
        try {
          const bitmap = await createImageBitmap(img);
          cleanup();
          resolve({
            bitmap,
            width: img.naturalWidth || bitmap.width,
            height: img.naturalHeight || bitmap.height,
            path: filePath,
            isHeic: false,
          });
        } catch (e) {
          cleanup();
          reject(e);
        }
      };

      img.onerror = () => {
        cleanup();
        reject(new Error(`Görsel decode edilemedi: "${filePath}"`));
      };

      img.src = objectUrl;
    });
  }
}
