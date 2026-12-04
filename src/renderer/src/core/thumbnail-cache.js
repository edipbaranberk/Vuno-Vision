/**
 * Vuno Vision - Thumbnail Cache
 * Dedicated, lightweight LRU cache specifically for small thumbnail bitmaps (120-180px).
 * Completely isolated from main ImageCache to guarantee zero memory starvation.
 */

export class ThumbnailCache {
  /**
   * @param {number} maxItems - Maximum number of cached thumbnails (default 120 items)
   * @param {number} maxMemoryBytes - Maximum memory for thumbnails (default 35 MB)
   */
  constructor(maxItems = 120, maxMemoryBytes = 35 * 1024 * 1024) {
    this.maxItems = maxItems;
    this.maxMemoryBytes = maxMemoryBytes;
    this.cache = new Map(); // path -> { bitmap, width, height, bytes, lastUsed }
    this.totalMemory = 0;
    this.evictedCount = 0;
  }

  /**
   * Retrieve cached thumbnail
   * @param {string} path 
   * @returns {{ bitmap: ImageBitmap, width: number, height: number } | null}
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
   * Store thumbnail bitmap
   * @param {string} path 
   * @param {{ bitmap: ImageBitmap, width: number, height: number }} data 
   * @param {string[]} protectedPaths 
   */
  set(path, data, protectedPaths = []) {
    if (!data || !data.bitmap) return;

    const existing = this.cache.get(path);
    if (existing && existing.bitmap === data.bitmap) {
      existing.lastUsed = Date.now();
      existing.width = data.width;
      existing.height = data.height;
      this.evictIfNeeded(protectedPaths);
      return;
    }

    if (existing) {
      this.safeClose(existing.bitmap);
      this.totalMemory = Math.max(0, this.totalMemory - existing.bytes);
      this.cache.delete(path);
    }

    const bytes = (data.width || 0) * (data.height || 0) * 4;

    this.cache.set(path, {
      bitmap: data.bitmap,
      width: data.width,
      height: data.height,
      bytes,
      lastUsed: Date.now(),
    });

    this.totalMemory += bytes;
    this.evictIfNeeded(protectedPaths);
  }

  /**
   * Check if thumbnail is cached
   * @param {string} path 
   * @returns {boolean}
   */
  has(path) {
    return this.cache.has(path);
  }

  /**
   * Evict LRU items when exceeding capacity
   * @param {string[]} protectedPaths 
   */
  evictIfNeeded(protectedPaths = []) {
    const protectedSet = new Set(protectedPaths);

    while (
      this.cache.size > 1 &&
      (this.cache.size > this.maxItems || this.totalMemory > this.maxMemoryBytes)
    ) {
      let oldestKey = null;
      let oldestTime = Infinity;

      for (const [k, item] of this.cache.entries()) {
        if (protectedSet.has(k)) continue;
        if (item.lastUsed < oldestTime) {
          oldestTime = item.lastUsed;
          oldestKey = k;
        }
      }

      if (!oldestKey) break;

      const victim = this.cache.get(oldestKey);
      if (victim) {
        this.safeClose(victim.bitmap);
        this.totalMemory -= victim.bytes;
        this.cache.delete(oldestKey);
        this.evictedCount++;
      }
    }
  }

  safeClose(bitmap) {
    if (bitmap && typeof bitmap.close === 'function') {
      try {
        bitmap.close();
      } catch (e) {
        console.warn('Thumbnail bitmap close error:', e);
      }
    }
  }

  clear() {
    for (const item of this.cache.values()) {
      this.safeClose(item.bitmap);
      this.evictedCount++;
    }
    this.cache.clear();
    this.totalMemory = 0;
  }

  getStats() {
    return {
      count: this.cache.size,
      totalMemoryMB: (this.totalMemory / (1024 * 1024)).toFixed(1),
      evictedCount: this.evictedCount,
    };
  }
}
