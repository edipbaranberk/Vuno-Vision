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
   * Store a decoded image in cache
   * @param {string} path 
   * @param {{ bitmap: ImageBitmap, width: number, height: number }} data 
   * @param {string[]} protectedPaths - Paths that must NOT be evicted (e.g. current ±1)
   * @param {'high'|'low'} priority 
   */
  set(path, data, protectedPaths = [], priority = 'high') {
    if (!data || !data.bitmap) return;

    // If already exists with different bitmap, close old bitmap
    if (this.cache.has(path)) {
      const existing = this.cache.get(path);
      if (existing.bitmap !== data.bitmap) {
        this.safeCloseBitmap(existing.bitmap);
        this.totalMemory -= existing.bytes;
      }
    }

    const bytes = (data.width || 0) * (data.height || 0) * 4; // 4 bytes per RGBA pixel

    // Large Bitmap Safety: If single image is > 80 MB (e.g. 24MP+ or 48MP),
    // pre-evict all unprotected items before inserting to avoid memory spikes
    if (bytes > 80 * 1024 * 1024 || (this.totalMemory + bytes) > this.maxMemoryBytes) {
      this.evictUnprotected(protectedPaths);
    }

    this.cache.set(path, {
      bitmap: data.bitmap,
      width: data.width,
      height: data.height,
      bytes,
      lastUsed: Date.now(),
      priority,
    });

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
        this.safeCloseBitmap(item.bitmap);
        this.totalMemory -= item.bytes;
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
        this.safeCloseBitmap(victim.bitmap);
        this.totalMemory -= victim.bytes;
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
    for (const item of this.cache.values()) {
      this.safeCloseBitmap(item.bitmap);
      this.evictedCount++;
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
