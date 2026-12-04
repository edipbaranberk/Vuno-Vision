/**
 * Vuno Vision - Image Cache
 * Adaptive LRU Cache for decoded ImageBitmaps with byte-level memory tracking,
 * aggressive eviction for massive (12MP, 24MP, 48MP) images, and bitmap.close() cleanup.
 */

export class ImageCache {
  /**
   * @param {number} maxItems - Maximum number of items
   * @param {number} maxMemoryBytes - Maximum total RAM in bytes (default 450 MB)
   */
  constructor(maxItems = 8, maxMemoryBytes = 450 * 1024 * 1024) {
    this.maxItems = maxItems;
    this.maxMemoryBytes = maxMemoryBytes;
    this.cache = new Map(); // path -> { bitmap, width, height, bytes, lastUsed, priority }
    this.totalMemory = 0;
    this.evictedCount = 0; // Telemetry: tracks count of safely closed bitmaps
  }

  /**
   * Retrieve a cached decoded image
   * @param {string} path 
   * @returns {{ bitmap: ImageBitmap, width: number, height: number, bytes: number } | null}
   */
  get(path) {
    const entry = this.cache.get(path);
    if (entry) {
      entry.lastUsed = Date.now();
      return entry;
    }
    return null;
  }

  /**
   * Byte size of every distinct bitmap on an image, including animation frames.
   * The first frame often aliases data.bitmap and is counted once.
   * @param {{ bitmap?: ImageBitmap, width?: number, height?: number, frames?: Array<{ bitmap?: ImageBitmap }> }} data
   */
  estimateBytes(data) {
    const seen = new Set();
    let total = 0;
    const add = (bitmap, fallbackW, fallbackH) => {
      if (!bitmap || seen.has(bitmap)) return;
      seen.add(bitmap);
      const width = bitmap.width || fallbackW || 0;
      const height = bitmap.height || fallbackH || 0;
      total += width * height * 4;
    };
    add(data.bitmap, data.width, data.height);
    if (Array.isArray(data.frames)) {
      for (const frame of data.frames) {
        add(frame?.bitmap, data.width, data.height);
      }
    }
    return total;
  }

  createEntry(path, data, bytes, priority) {
    return {
      bitmap: data.bitmap,
      width: data.width,
      height: data.height,
      bytes,
      lastUsed: Date.now(),
      priority,
      path: data.path || path,
      format: data.format,
      isAnimated: data.isAnimated,
      isHeic: data.isHeic,
      isRaw: data.isRaw,
      isVideo: data.isVideo,
      videoUrl: data.videoUrl,
      duration: data.duration,
      unsupportedCodec: data.unsupportedCodec,
      frames: data.frames,
      frameCount: data.frameCount,
      decoder: data.decoder,
      ensureFrame: data.ensureFrame,
    };
  }

  isBitmapShared(bitmap, exceptEntry) {
    for (const entry of this.cache.values()) {
      if (entry === exceptEntry) continue;
      if (entry.bitmap === bitmap) return true;
      if (Array.isArray(entry.frames) && entry.frames.some((frame) => frame?.bitmap === bitmap)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Close every bitmap owned only by this entry. Shared bitmaps stay open.
   * @param {object} entry
   */
  releaseEntry(entry) {
    if (!entry) return;
    const bitmaps = new Set();
    if (entry.bitmap) bitmaps.add(entry.bitmap);
    if (Array.isArray(entry.frames)) {
      for (const frame of entry.frames) {
        if (frame?.bitmap) bitmaps.add(frame.bitmap);
      }
    }
    for (const bitmap of bitmaps) {
      if (this.isBitmapShared(bitmap, entry)) continue;
      this.safeCloseBitmap(bitmap);
    }
    if (entry.decoder && typeof entry.decoder.close === 'function') {
      try { entry.decoder.close(); } catch (_) {}
      entry.decoder = null;
    }
  }

  /**
   * Store a decoded image in cache
   * @param {string} path
   * @param {{ bitmap: ImageBitmap, width: number, height: number, frames?: Array<object>, path?: string, format?: string }} data
   * @param {string[]} protectedPaths - Paths that must NOT be evicted (e.g. current ±1)
   * @param {'high'|'low'} priority
   */
  set(path, data, protectedPaths = [], priority = 'high') {
    if (!data || !data.bitmap) return;

    const existing = this.cache.get(path);
    if (existing && existing.bitmap === data.bitmap) {
      existing.lastUsed = Date.now();
      existing.priority = priority;
      if (data.path) existing.path = data.path;
      if (data.format) existing.format = data.format;
      if (data.isAnimated != null) existing.isAnimated = data.isAnimated;
      if (data.isHeic != null) existing.isHeic = data.isHeic;
      if (data.isRaw != null) existing.isRaw = data.isRaw;
      if (data.isVideo != null) existing.isVideo = data.isVideo;
      if (data.videoUrl) existing.videoUrl = data.videoUrl;
      if (data.duration != null) existing.duration = data.duration;
      if (data.unsupportedCodec != null) existing.unsupportedCodec = data.unsupportedCodec;
      if (Array.isArray(data.frames) && data.frames.length) existing.frames = data.frames;
      if (data.frameCount) existing.frameCount = data.frameCount;
      this.evictIfNeeded(protectedPaths);
      return;
    }

    if (existing) {
      this.totalMemory = Math.max(0, this.totalMemory - existing.bytes);
      this.releaseEntry(existing);
      this.cache.delete(path);
    }

    const bytes = this.estimateBytes(data);

    // Large Bitmap Safety: If single image is > 80 MB (e.g. 24MP+ or 48MP),
    // pre-evict all unprotected items before inserting to avoid memory spikes
    if (bytes > 80 * 1024 * 1024 || (this.totalMemory + bytes) > this.maxMemoryBytes) {
      this.evictUnprotected(protectedPaths);
    }

    this.cache.set(path, this.createEntry(path, data, bytes, priority));
    this.totalMemory += bytes;
    this.evictIfNeeded(protectedPaths);
  }

  /**
   * Check if an image is in cache
   * @param {string} path 
   * @returns {boolean}
   */
  has(path) {
    return this.cache.has(path);
  }

  /**
   * Pre-emptively evict all non-protected items under heavy memory pressure
   * @param {string[]} protectedPaths 
   */
  evictUnprotected(protectedPaths = []) {
    const protectedSet = new Set(protectedPaths);

    for (const [k, item] of Array.from(this.cache.entries())) {
      if (!protectedSet.has(k)) {
        this.totalMemory = Math.max(0, this.totalMemory - item.bytes);
        this.releaseEntry(item);
        this.cache.delete(k);
        this.evictedCount++;
      }
    }
  }

  /**
   * Evict least-recently-used items when exceeding item count or memory limit
   * @param {string[]} protectedPaths 
   */
  evictIfNeeded(protectedPaths = []) {
    const protectedSet = new Set(protectedPaths);

    while (
      this.cache.size > 1 &&
      (this.cache.size > this.maxItems || this.totalMemory > this.maxMemoryBytes)
    ) {
      let candidateKey = null;
      let oldestTime = Infinity;

      // Pass 1: Try to evict low-priority items not in protected list
      for (const [k, item] of this.cache.entries()) {
        if (protectedSet.has(k)) continue;
        if (item.priority === 'low' && item.lastUsed < oldestTime) {
          oldestTime = item.lastUsed;
          candidateKey = k;
        }
      }

      // Pass 2: If no low-priority item found, evict oldest non-protected item
      if (!candidateKey) {
        for (const [k, item] of this.cache.entries()) {
          if (protectedSet.has(k)) continue;
          if (item.lastUsed < oldestTime) {
            oldestTime = item.lastUsed;
            candidateKey = k;
          }
        }
      }

      // If everything remaining is protected, stop
      if (!candidateKey) {
        break;
      }

      const victim = this.cache.get(candidateKey);
      if (victim) {
        this.totalMemory = Math.max(0, this.totalMemory - victim.bytes);
        this.releaseEntry(victim);
        this.cache.delete(candidateKey);
        this.evictedCount++;
      }
    }
  }

  /**
   * Safely close an ImageBitmap to release GPU texture memory
   * @param {ImageBitmap} bitmap 
   */
  safeCloseBitmap(bitmap) {
    if (bitmap && typeof bitmap.close === 'function') {
      try {
        bitmap.close();
      } catch (e) {
        console.warn('Bitmap close error:', e);
      }
    }
  }

  /**
   * Close all bitmaps and reset cache
   */
  clear() {
      const seen = new Set();
      const decoders = new Set();
      for (const item of this.cache.values()) {
        if (item.decoder) decoders.add(item.decoder);
        const bitmaps = [item.bitmap];
      if (Array.isArray(item.frames)) {
        for (const frame of item.frames) {
          if (frame?.bitmap) bitmaps.push(frame.bitmap);
        }
      }
      for (const bitmap of bitmaps) {
        if (!bitmap || seen.has(bitmap)) continue;
        seen.add(bitmap);
        this.safeCloseBitmap(bitmap);
      }
      this.evictedCount++;
    }
    for (const decoder of decoders) {
      try { decoder.close(); } catch (_) {}
    }
    this.cache.clear();
    this.totalMemory = 0;
  }

  /**
   * Return telemetry stats for debugging and assertions
   */
  getStats() {
    return {
      count: this.cache.size,
      totalMemoryMB: (this.totalMemory / (1024 * 1024)).toFixed(1),
      totalMemoryBytes: this.totalMemory,
      evictedCount: this.evictedCount,
      keys: Array.from(this.cache.keys()),
    };
  }
}
