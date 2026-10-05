/**
 * Vuno Vision - Filmstrip Navigation Component
 * Virtualized horizontal thumbnail carousel with IntersectionObserver,
 * Windows 11 Liquid Mica styling, keyboard shortcuts, and smooth auto-centering.
 */

export class Filmstrip {
  /**
   * @param {HTMLElement} container 
   * @param {import('../core/thumbnail-loader.js').ThumbnailLoader} loader 
   * @param {function(number): void} onSelect 
   */
  constructor(container, loader, onSelect) {
    this.container = container;
    this.loader = loader;
    this.onSelect = onSelect;

    this.track = container.querySelector('#filmstrip-track');
    this.btnScrollLeft = container.querySelector('#filmstrip-scroll-left');
    this.btnScrollRight = container.querySelector('#filmstrip-scroll-right');

    this.files = [];
    this.currentIndex = -1;
    this.isVisible = true;

    // Map of index -> DOM element
    this.items = new Map();
    // Intersection observer for lazy-loading only visible thumbnails
    this.observer = null;

    this.initEvents();
  }

  initEvents() {
    // Prevent any pointerdown or dblclick in the filmstrip from bubbling to viewport canvas
    this.container?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    this.container?.addEventListener('dblclick', (e) => {
      e.stopPropagation();
    });

    // Arrow button image navigation (previous / next image with auto-centering)
    this.btnScrollLeft?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.navigateRelative(-1);
    });

    this.btnScrollRight?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.navigateRelative(1);
    });

    // Mouse wheel over filmstrip scrolls horizontally
    this.track?.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        this.track.scrollLeft += e.deltaY * 0.8;
      }
    }, { passive: false });

    // Setup IntersectionObserver for visible-only lazy thumbnail loading
    this.observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const index = parseInt(entry.target.dataset.index, 10);
          this.loadThumbnail(index, entry.target);
        }
      }
    }, {
      root: this.track,
      rootMargin: '100px', // Pre-fetch 100px before scrolling into view
      threshold: 0.01,
    });
  }

  navigateRelative(delta) {
    if (!this.files || this.files.length === 0) return;
    const total = this.files.length;
    const newIdx = (this.currentIndex + delta + total) % total;
    this.setActiveIndex(newIdx);
    this.onSelect?.(newIdx);
  }

  scrollBy(delta) {
    if (this.track) {
      this.track.scrollBy({ left: delta, behavior: 'smooth' });
    }
  }

  /**
   * Set list of files and render virtual placeholder strip
   * @param {Array<{ path: string, name: string }>} files 
   * @param {number} activeIndex 
   */
  setFiles(files, activeIndex = 0) {
    this.files = files || [];
    this.currentIndex = activeIndex;

    if (!this.track) return;

    // Disconnect previous observers and clear track
    this.observer.disconnect();
    this.track.innerHTML = '';
    this.items.clear();

    if (this.files.length === 0) {
      this.hide();
      return;
    }

    // Build virtual lightweight placeholder nodes
    const fragment = document.createDocumentFragment();

    this.files.forEach((file, idx) => {
      const itemEl = document.createElement('div');
      itemEl.className = `filmstrip-item ${idx === this.currentIndex ? 'active' : ''}`;
      itemEl.dataset.index = idx;
      itemEl.title = `${idx + 1}. ${file.name}`;

      // Inner canvas for thumbnail drawing
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.className = 'thumb-canvas';
      itemEl.appendChild(thumbCanvas);

      // Skeleton placeholder glow
      const placeholder = document.createElement('div');
      placeholder.className = 'thumb-skeleton';
      itemEl.appendChild(placeholder);

      itemEl.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });

      itemEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.currentIndex !== idx) {
          this.setActiveIndex(idx);
          this.onSelect?.(idx);
        }
      });

      this.items.set(idx, itemEl);
      this.observer.observe(itemEl);
      fragment.appendChild(itemEl);
    });

    this.track.appendChild(fragment);

    // Scroll active item to center
    this.scrollToIndex(this.currentIndex);
  }

  /**
   * Lazy load and render thumbnail into the item element
   * @param {number} index 
   * @param {HTMLElement} itemEl 
   */
  async loadThumbnail(index, itemEl) {
    if (itemEl.dataset.loaded === 'true') return;

    const file = this.files[index];
    if (!file) return;

    try {
      const data = await this.loader.load(file.path);
      if (!data || !data.bitmap) return;

      const canvas = itemEl.querySelector('.thumb-canvas');
      const skeleton = itemEl.querySelector('.thumb-skeleton');

      if (canvas) {
        // Set canvas resolution to backing thumbnail size
        canvas.width = data.width;
        canvas.height = data.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(data.bitmap, 0, 0);
        canvas.style.display = 'block';
      }

      if (skeleton) {
        skeleton.style.display = 'none';
      }

      itemEl.dataset.loaded = 'true';
      // Stop observing once loaded
      this.observer.unobserve(itemEl);

    } catch (err) {
      // Non-fatal thumbnail failure, leave graceful placeholder
    }
  }

  /**
   * Update active selection without rebuilding DOM
   * @param {number} newIndex 
   */
  setActiveIndex(newIndex) {
    if (this.currentIndex === newIndex) return;

    const oldEl = this.items.get(this.currentIndex);
    if (oldEl) oldEl.classList.remove('active');

    this.currentIndex = newIndex;

    const newEl = this.items.get(newIndex);
    if (newEl) {
      newEl.classList.add('active');
      this.scrollToIndex(newIndex);
    }
  }

  scrollToIndex(index) {
    const el = this.items.get(index);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  toggle() {
    this.isVisible = !this.isVisible;
    if (this.container) {
      this.container.style.display = this.isVisible ? 'flex' : 'none';
    }
    return this.isVisible;
  }

  show() {
    this.isVisible = true;
    if (this.container) this.container.style.display = 'flex';
  }

  hide() {
    this.isVisible = false;
    if (this.container) this.container.style.display = 'none';
  }
}
