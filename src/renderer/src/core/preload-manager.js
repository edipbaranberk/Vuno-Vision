/**
 * Vuno Vision - Predictive Preload Engine
 * Manages ±1 high-priority and ±2 low-priority decode queue with concurrency control and cancellation.
 */

export class PreloadManager {
  /**
   * @param {import('./image-loader.js').ImageLoader} loader 
   * @param {import('./image-cache.js').ImageCache} cache 
   */
  constructor(loader, cache) {
    this.loader = loader;
    this.cache = cache;

    this.fileList = [];
    this.currentIndex = -1;

    // Active AbortControllers for pending preloads: path -> AbortController
    this.activeControllers = new Map();

    // Queued paths
    this.highPriorityQueue = [];
    this.lowPriorityQueue = [];

    this.activeWorkers = 0;
    this.maxConcurrent = 2; // Strict concurrency cap to prevent UI/disk stalls
    this.idleHandle = null;
    this.generation = 0;
  }

  /**
   * Update gallery file list and current active index
   * @param {Array<{ path: string, name: string }>} files 
   * @param {number} currentIndex 
   */
  update(files, currentIndex) {
    this.fileList = files || [];
    this.currentIndex = currentIndex;

    this.rebuildQueue();
  }

  /**
   * Rebuild the ±1 (high) and ±2 (low) preload targets
   */
  rebuildQueue() {
    if (!this.fileList || this.fileList.length <= 1 || this.currentIndex < 0) {
      this.cancelAll();
      return;
    }

    const total = this.fileList.length;
    const cur = this.currentIndex;

    // Determine target indices
    const highIndices = [
      (cur + 1) % total,
      (cur - 1 + total) % total,
    ];

    const lowIndices = [];
    if (total > 3) {
      lowIndices.push((cur + 2) % total);
      lowIndices.push((cur - 2 + total) % total);
    }

    const highPaths = highIndices.map(i => this.fileList[i]?.path).filter(Boolean);
    const lowPaths = lowIndices.map(i => this.fileList[i]?.path).filter(Boolean);

    const neededPaths = new Set([...highPaths, ...lowPaths]);

    // Cancel any active preloads that are no longer in the ±2 neighborhood
    for (const [path, controller] of this.activeControllers.entries()) {
      if (!neededPaths.has(path)) {
        controller.abort();
        this.activeControllers.delete(path);
      }
    }

    // Filter out items already cached
    this.highPriorityQueue = highPaths.filter(p => !this.cache.has(p));
    this.lowPriorityQueue = lowPaths.filter(p => !this.cache.has(p) && !this.highPriorityQueue.includes(p));

    this.processQueue();
  }

  /**
   * Process items in the queue with concurrency limits
   */
  processQueue() {
    while (this.activeWorkers < this.maxConcurrent && this.highPriorityQueue.length > 0) {
      const nextPath = this.highPriorityQueue.shift();
      if (nextPath && !this.cache.has(nextPath) && !this.activeControllers.has(nextPath)) {
        this.startPreload(nextPath, 'high');
      }
    }

    // If slots remain and high queue is empty, trigger low-priority in idle slot
    if (this.activeWorkers < this.maxConcurrent && this.lowPriorityQueue.length > 0) {
      if (this.idleHandle) cancelIdleCallback?.(this.idleHandle);

      const runIdle = () => {
        if (this.activeWorkers < this.maxConcurrent && this.lowPriorityQueue.length > 0) {
          const nextPath = this.lowPriorityQueue.shift();
          if (nextPath && !this.cache.has(nextPath) && !this.activeControllers.has(nextPath)) {
            this.startPreload(nextPath, 'low');
          }
        }
      };

      if (typeof requestIdleCallback === 'function') {
        this.idleHandle = requestIdleCallback(runIdle, { timeout: 150 });
      } else {
        this.idleHandle = setTimeout(runIdle, 40);
      }
    }
  }

  /**
   * Start preloading a single image
   * @param {string} path 
   * @param {'high'|'low'} priority 
   */
  async startPreload(path, priority) {
    const generation = this.generation;
    this.activeWorkers++;
    const controller = new AbortController();
    this.activeControllers.set(path, controller);

    try {
      const data = await this.loader.load(path, controller.signal);
      if (generation !== this.generation || controller.signal.aborted) return;
      if (data && data.bitmap) {
        // Calculate protected paths (current ±1)
        const protectedPaths = this.getProtectedPaths();
        this.cache.set(path, data, protectedPaths, priority);
      }
    } catch (err) {
      // Aborted or non-fatal decode error during background preload
    } finally {
      this.activeControllers.delete(path);
      this.activeWorkers = Math.max(0, this.activeWorkers - 1);
      if (generation === this.generation) {
        this.processQueue();
      }
    }
  }

  /**
   * Paths that should not be evicted from cache during current view
   */
  getProtectedPaths() {
    if (!this.fileList || this.fileList.length === 0 || this.currentIndex < 0) return [];
    const total = this.fileList.length;
    const cur = this.currentIndex;

    return [
      this.fileList[cur]?.path,
      this.fileList[(cur + 1) % total]?.path,
      this.fileList[(cur - 1 + total) % total]?.path,
    ].filter(Boolean);
  }

  /**
   * Cancel all in-flight preloads
   */
  cancelAll() {
    this.generation++;
    for (const controller of this.activeControllers.values()) {
      controller.abort();
    }
    this.activeControllers.clear();
    this.highPriorityQueue = [];
    this.lowPriorityQueue = [];
    if (this.idleHandle != null) {
      if (typeof cancelIdleCallback === 'function') cancelIdleCallback(this.idleHandle);
      clearTimeout(this.idleHandle);
      this.idleHandle = null;
    }
    // Leave activeWorkers alone. In-flight loads decrement it when they finish,
    // so the concurrency cap cannot drop below zero and start a decode storm.
  }
}
