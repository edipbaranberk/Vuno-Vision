/**
 * Vuno Vision - Adaptive LRU ImageBitmap Cache
 * Ensures fast instant switching while preventing memory leaks.
 */

export class ImageCache {
  /**
   * @param {number} maxItems - Maximum number of decoded bitmaps in RAM
   */
  constructor(maxItems = 8) {
    this.maxItems = maxItems;
    this.cache = new Map();
  }

  /**
   * Retrieve a cached decoded image
   * @param {string} key 
   * @returns {{ bitmap: ImageBitmap, width: number, height: number } | null}
   */
  get(key) {
    const entry = this.cache.get(key);
    if (entry) {
      entry.lastUsed = Date.now();
      return entry;
    }
    return null;
  }

  /**
   * Store a decoded image in cache
   * @param {string} key 
   * @param {{ bitmap: ImageBitmap, width: number, height: number }} data 
   * @param {string[]} protectedKeys - Keys that should not be evicted (e.g. current and ±1 neighbors)
   */
  set(key, data, protectedKeys = []) {
    if (this.cache.has(key)) {
      const existing = this.cache.get(key);
      if (existing.bitmap !== data.bitmap) {
        existing.bitmap.close();
      }
    }

    this.cache.set(key, {
      ...data,
      lastUsed: Date.now(),
    });

    this.evictIfNeeded(protectedKeys);
  }

  /**
   * Check if image is cached
   * @param {string} key 
   * @returns {boolean}
   */
  has(key) {
    return this.cache.has(key);
  }

  /**
   * Evict oldest unreferenced items when cache exceeds capacity
   * @param {string[]} protectedKeys 
   */
  evictIfNeeded(protectedKeys = []) {
    if (this.cache.size <= this.maxItems) return;

    const protectedSet = new Set(protectedKeys);
    let oldestKey = null;
    let oldestTime = Infinity;

    for (const [k, entry] of this.cache.entries()) {
      if (protectedSet.has(k)) continue;
      if (entry.lastUsed < oldestTime) {
        oldestTime = entry.lastUsed;
        oldestKey = k;
      }
    }

    if (oldestKey) {
      const victim = this.cache.get(oldestKey);
      if (victim && victim.bitmap && typeof victim.bitmap.close === 'function') {
        try {
          victim.bitmap.close();
        } catch (e) {
          console.warn('Error closing bitmap:', e);
        }
      }
      this.cache.delete(oldestKey);
    }
  }

  /**
   * Release all bitmaps and clear cache
   */
  clear() {
    for (const entry of this.cache.values()) {
      if (entry && entry.bitmap && typeof entry.bitmap.close === 'function') {
        try {
          entry.bitmap.close();
        } catch (e) {
          // ignore
        }
      }
    }
    this.cache.clear();
  }
}
