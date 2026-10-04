/**
 * Vuno Vision - Smart Gallery Isolated Cache
 * Strictly independent from ImageCache and ThumbnailCache.
 * Caches content SHA-256 and perceptual features keyed by:
 * [File Path + File Size + Modified Time]
 * Automatically invalidates entries when file size or mtime changes.
 */

const STORAGE_KEY = 'vuno_smart_gallery_cache_v1';
const MAX_ENTRIES = 10000;

export class SmartGalleryCache {
  constructor() {
    this.memoryCache = new Map();
    this.hits = 0;
    this.misses = 0;
    this.loadFromStorage();
  }

  /**
   * Load persisted cache entries from localStorage (failsafe)
   */
  loadFromStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            for (const item of parsed) {
              if (item && item.path) {
                this.memoryCache.set(item.path.toLowerCase(), item);
              }
            }
          }
        }
      }
    } catch (_) {
      // Memory cache remains functional if localStorage is disabled/full
    }
  }

  /**
   * Persist cache to localStorage
   */
  saveToStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        // Keep within MAX_ENTRIES
        const items = Array.from(this.memoryCache.values()).slice(-MAX_ENTRIES);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      }
    } catch (_) {
      // Ignore quota errors
    }
  }

  /**
   * Lookup cached features for a file.
   * Enforces strict validation of size and mtime.
   * @param {string} filePath 
   * @param {number} currentSize 
   * @param {number} currentMtime 
   * @returns {object|null}
   */
  get(filePath, currentSize, currentMtime) {
    if (!filePath) return null;
    const key = filePath.toLowerCase();
    const cached = this.memoryCache.get(key);

    if (!cached) {
      this.misses++;
      return null;
    }

    // Invalidation check: size or mtime change
    const sizeMatches = currentSize === undefined || cached.size === currentSize;
    const mtimeMatches = currentMtime === undefined || Math.abs(cached.mtime - currentMtime) < 2.0;

    if (!sizeMatches || !mtimeMatches) {
      // Stale entry: Invalidate
      this.memoryCache.delete(key);
      this.misses++;
      return null;
    }

    this.hits++;
    return cached;
  }

  /**
   * Cache computed features for a file
   * @param {string} filePath 
   * @param {object} data - { size, mtime, sha256, pHash, dHash, sharpness, histogram, width, height, hasExif }
   */
  set(filePath, data) {
    if (!filePath || !data) return;
    const key = filePath.toLowerCase();

    // Ensure array format for histogram is serializable
    let serializableHist = data.histogram;
    if (data.histogram && data.histogram.buffer) {
      serializableHist = Array.from(data.histogram);
    }

    const record = {
      path: filePath,
      size: data.size,
      mtime: data.mtime,
      sha256: data.sha256 || null,
      pHash: data.pHash || null,
      dHash: data.dHash || null,
      sharpness: data.sharpness || 0,
      histogram: serializableHist || null,
      width: data.width || 0,
      height: data.height || 0,
      hasExif: !!data.hasExif,
      cachedAt: Date.now(),
    };

    // LRU eviction if over max
    if (this.memoryCache.size >= MAX_ENTRIES) {
      const firstKey = this.memoryCache.keys().next().value;
      this.memoryCache.delete(firstKey);
    }

    this.memoryCache.set(key, record);
    this.scheduleSave();
  }

  /**
   * Debounced save to storage
   */
  scheduleSave() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.saveToStorage();
    }, 2000);
  }

  /**
   * Invalidate a single file path (e.g. after editing or trashing)
   * @param {string} filePath 
   */
  invalidate(filePath) {
    if (!filePath) return;
    this.memoryCache.delete(filePath.toLowerCase());
    this.scheduleSave();
  }

  /**
   * Prune records for files that no longer exist in the directory
   * @param {Set<string>|Array<string>} existingFilePaths 
   */
  pruneMissing(existingFilePaths) {
    const validSet = new Set(
      Array.from(existingFilePaths).map(p => p.toLowerCase())
    );
    for (const [key] of this.memoryCache.entries()) {
      if (!validSet.has(key)) {
        this.memoryCache.delete(key);
      }
    }
    this.scheduleSave();
  }

  /**
   * Clear all cached data
   */
  clear() {
    this.memoryCache.clear();
    this.hits = 0;
    this.misses = 0;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_) {}
  }

  /**
   * Get cache telemetry stats
   */
  getStats() {
    const totalRequests = this.hits + this.misses;
    return {
      count: this.memoryCache.size,
      hits: this.hits,
      misses: this.misses,
      hitRatio: totalRequests > 0 ? (this.hits / totalRequests).toFixed(2) : '0.00',
    };
  }
}
