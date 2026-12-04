/**
 * Vuno Vision - Image Loader Pipeline
 * High-performance format router:
 *   - Native formats (JPG, PNG, WebP, AVIF, BMP, ICO) -> createImageBitmap()
 *   - Vector graphics (SVG) -> HTMLImageElement fallback -> createImageBitmap()
 *   - Apple HEIC/HEIF -> Dedicated libheif WASM Web Worker
 */

import HeicWorker from '../workers/heic-worker.js?worker';
import { toVunoFileUrl } from './vuno-url.js';

async function keepAnimatedFrames(image, index) {
  const frames = image.frames;
  if (!frames || !image.decoder) return;
  const total = frames.length;
  const current = ((index % total) + total) % total;
  const keep = new Set([
    current,
    (current + 1) % total,
    (current - 1 + total) % total,
  ]);

  const decodeOne = (frameIndex) => {
    if (frames[frameIndex]?.bitmap) return Promise.resolve(frames[frameIndex].bitmap);
    if (image._frameJobs.has(frameIndex)) return image._frameJobs.get(frameIndex);
    const job = (async () => {
      const result = await image.decoder.decode({ frameIndex });
      const bitmap = await createImageBitmap(result.image);
      const duration = Math.max(20, Math.round((result.image.duration || 100000) / 1000));
      result.image.close();
      frames[frameIndex].bitmap = bitmap;
      frames[frameIndex].duration = duration;
      return bitmap;
    })().finally(() => image._frameJobs.delete(frameIndex));
    image._frameJobs.set(frameIndex, job);
    return job;
  };

  await decodeOne(current);
  image.bitmap = frames[current].bitmap;
  for (const frameIndex of keep) {
    if (frameIndex !== current) decodeOne(frameIndex).catch(() => {});
  }
  for (let i = 0; i < total; i++) {
    if (keep.has(i) || !frames[i].bitmap) continue;
    try { frames[i].bitmap.close(); } catch (_) {}
    frames[i].bitmap = null;
  }
}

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
        const pending = Array.from(this.pendingHeicRequests.values());
        this.pendingHeicRequests.clear();
        for (const cb of pending) {
          try {
            cb({ success: false, error: err?.message || 'HEIC worker crashed' });
          } catch (_) {}
        }
        try { this.heicWorker?.terminate(); } catch (_) {}
        this.heicWorker = null;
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

    // Only deduplicate foreground (non-abortable) loads so background preload aborts never cancel active navigation
    if (!signal && this.inFlight.has(filePath)) {
      return this.inFlight.get(filePath);
    }

    const decodePromise = this._executeLoad(filePath, signal).finally(() => {
      if (!signal) {
        this.inFlight.delete(filePath);
      }
    });

    if (!signal) {
      this.inFlight.set(filePath, decodePromise);
    }
    return decodePromise;
  }

  /**
   * Internal decode router
   * @param {string} filePath 
   * @param {AbortSignal} [signal] 
   */
  async _executeLoad(filePath, signal) {
    const url = toVunoFileUrl(filePath);
    const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
    const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);

    // Route 0: Lightweight Video Preview (stream via Range requests, extract poster bitmap without buffering full file)
    if (isVideo) {
      return await this._loadVideoPoster(url, filePath, ext, signal);
    }

    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`Dosya okunamadı (${response.status}: ${response.statusText})`);
    }

    const blob = await response.blob();
    if (signal?.aborted) {
      throw new DOMException('Yükleme iptal edildi', 'AbortError');
    }

    const isHeic = ext === '.heic' || ext === '.heif';
    const isRaw = ['.arw', '.srf', '.sr2', '.cr2', '.cr3', '.crw', '.nef', '.nrw', '.dng', '.raf', '.orf', '.rw2', '.pef'].includes(ext);

    // Route 1: Apple HEIC/HEIF via dedicated Web Worker
    if (isHeic) {
      return await this._loadViaHeicWorker(blob, filePath, signal);
    }

    // Route 1.5: Animated GIF / WebP / APNG via WebCodecs ImageDecoder
    if (typeof ImageDecoder !== 'undefined' && (ext === '.gif' || ext === '.webp' || ext === '.apng')) {
      let decoder = null;
      try {
        const mimeType = ext === '.gif' ? 'image/gif' : (ext === '.webp' ? 'image/webp' : 'image/png');
        const buffer = await blob.arrayBuffer();
        decoder = new ImageDecoder({ data: buffer, type: mimeType });
        await decoder.tracks.ready;
        const track = decoder.tracks.selectedTrack;

        if (track && track.animated && track.frameCount > 1) {
          const frameCount = track.frameCount;
          const first = await decoder.decode({ frameIndex: 0 });
          const firstBitmap = await createImageBitmap(first.image);
          const firstDuration = Math.max(20, Math.round((first.image.duration || 100000) / 1000));
          first.image.close();

          const frames = [];
          for (let i = 0; i < frameCount; i++) {
            frames.push({
              bitmap: i === 0 ? firstBitmap : null,
              duration: i === 0 ? firstDuration : 100,
            });
          }

          const image = {
            bitmap: firstBitmap,
            width: firstBitmap.width,
            height: firstBitmap.height,
            path: filePath,
            isHeic: false,
            isRaw: false,
            format: ext.replace('.', ''),
            isAnimated: true,
            frames,
            frameCount,
            decoder,
          };
          image._frameJobs = new Map();
          image.ensureFrame = (index) => keepAnimatedFrames(image, index);
          image.ensureFrame(1).catch(() => {});
          return image;
        }
        // Static GIF/WebP/APNG: close decoder immediately to avoid leaking WebCodecs resources
        try { decoder.close(); } catch (_) {}
      } catch (animErr) {
        if (decoder) {
          try { decoder.close(); } catch (_) {}
        }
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

      const onAbort = () => {
        cleanup();
        reject(new DOMException('Yükleme iptal edildi', 'AbortError'));
      };

      const cleanup = () => {
        if (signal) {
          signal.removeEventListener('abort', onAbort);
        }
        URL.revokeObjectURL(objectUrl);
      };

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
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

  /**
   * Extract a lightweight first-frame poster ImageBitmap from a video file without reading full file into memory
   * @param {string} url 
   * @param {string} filePath 
   * @param {string} ext 
   * @param {AbortSignal} [signal] 
   */
  async _loadVideoPoster(url, filePath, ext, signal) {
    if (signal?.aborted) {
      throw new DOMException('Yükleme iptal edildi', 'AbortError');
    }

    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.crossOrigin = 'anonymous';

      let settled = false;
      const cleanup = () => {
        clearTimeout(timeoutId);
        try {
          video.pause();
          video.removeAttribute('src');
          video.load();
        } catch (_) {}
      };

      const finishWithPoster = async () => {
        if (settled) return;
        settled = true;
        try {
          const width = video.videoWidth || 1280;
          const height = video.videoHeight || 720;
          const duration = Number.isFinite(video.duration) ? video.duration : 0;
          const bitmap = await createImageBitmap(video);
          cleanup();
          resolve({
            bitmap,
            width,
            height,
            duration,
            path: filePath,
            videoUrl: url,
            isVideo: true,
            isHeic: false,
            isRaw: false,
            format: ext.replace('.', ''),
          });
        } catch (_) {
          const fallbackBmp = await this._createFallbackVideoBitmap(filePath);
          cleanup();
          resolve({
            bitmap: fallbackBmp,
            width: 1280,
            height: 720,
            duration: 0,
            path: filePath,
            videoUrl: url,
            isVideo: true,
            unsupportedCodec: true,
            isHeic: false,
            isRaw: false,
            format: ext.replace('.', ''),
          });
        }
      };

      const handleError = async () => {
        if (settled) return;
        settled = true;
        cleanup();
        // Verify if file is actually missing (404)
        try {
          const checkRes = await fetch(url, { headers: { Range: 'bytes=0-0' } });
          if (checkRes.status === 404) {
            return reject(new Error('Dosya okunamadı (404: Not Found)'));
          }
        } catch (_) {}

        // File exists, but codec might require Vuno Media Player (mpv)
        const fallbackBmp = await this._createFallbackVideoBitmap(filePath);
        resolve({
          bitmap: fallbackBmp,
          width: 1280,
          height: 720,
          duration: 0,
          path: filePath,
          videoUrl: url,
          isVideo: true,
          unsupportedCodec: true,
          isHeic: false,
          isRaw: false,
          format: ext.replace('.', ''),
        });
      };

      const timeoutId = setTimeout(() => {
        if (!settled) {
          if (video.readyState >= 2) {
            finishWithPoster();
          } else {
            handleError();
          }
        }
      }, 3500);

      if (signal) {
        signal.addEventListener('abort', () => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(new DOMException('Yükleme iptal edildi', 'AbortError'));
        }, { once: true });
      }

      video.addEventListener('loadeddata', () => {
        const dur = Number.isFinite(video.duration) ? video.duration : 0;
        if (dur > 0.2) {
          const targetTime = Math.min(0.15, dur * 0.05);
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            finishWithPoster();
          };
          video.addEventListener('seeked', onSeeked, { once: true });
          try {
            video.currentTime = targetTime;
          } catch (_) {
            finishWithPoster();
          }
        } else {
          finishWithPoster();
        }
      }, { once: true });

      video.addEventListener('error', handleError, { once: true });
      video.src = url;
    });
  }

  async _createFallbackVideoBitmap(filePath) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 360);

    // Subtle play circle
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.arc(320, 165, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(308, 145);
    ctx.lineTo(342, 165);
    ctx.lineTo(308, 185);
    ctx.closePath();
    ctx.fill();

    const name = (filePath || '').split(/[\\/]/).pop() || 'Video';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '500 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name.slice(0, 48), 320, 238);

    return await createImageBitmap(canvas);
  }
}
