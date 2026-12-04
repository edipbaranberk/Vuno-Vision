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
   * @param {function(string): void} [onMissing]
   */
  constructor(container, loader, onSelect, onMissing) {
    this.container = container;
    this.loader = loader;
    this.onSelect = onSelect;
    this.onMissing = onMissing;

    this.track = container.querySelector('#filmstrip-track');
    this.btnScrollLeft = container.querySelector('#filmstrip-scroll-left');
    this.btnScrollRight = container.querySelector('#filmstrip-scroll-right');

    this.files = [];
    this.currentIndex = -1;
    this.isVisible = true;
    this.virtualized = false;
    this.windowStart = -1;
    this.windowEnd = -1;
    this.itemStride = 72;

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

    this.track?.addEventListener('scroll', () => {
      if (this.virtualized) this.renderWindow();
    }, { passive: true });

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
    this.onSelect?.(newIdx);
  }

  scrollBy(delta) {
    if (this.track) {
      this.track.scrollBy({ left: delta, behavior: 'smooth' });
    }
  }

  createItem(idx) {
    const file = this.files[idx];
    const itemEl = document.createElement('div');
    itemEl.className = `filmstrip-item ${idx === this.currentIndex ? 'active' : ''}`;
    itemEl.dataset.index = idx;
    itemEl.title = file ? `${idx + 1}. ${file.name}` : '';
    if (this.virtualized) itemEl.style.width = '64px';

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.className = 'thumb-canvas';
    itemEl.appendChild(thumbCanvas);

    const placeholder = document.createElement('div');
    placeholder.className = 'thumb-skeleton';
    itemEl.appendChild(placeholder);

    const ext = (file?.ext || file?.name?.slice(file.name.lastIndexOf('.')) || '').toLowerCase();
    if (file?.isVideo || ext === '.mp4' || ext === '.webm' || ext === '.mov') {
      const videoBadge = document.createElement('span');
      videoBadge.className = 'thumb-video-badge';
      videoBadge.textContent = '▶';
      itemEl.appendChild(videoBadge);
    }

    itemEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });

    itemEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const index = parseInt(itemEl.dataset.index, 10);
      if (this.currentIndex !== index) {
        this.onSelect?.(index);
      }
    });

    return itemEl;
  }

  /**
   * Set list of files and render the strip.
   * Folders larger than 48 images keep only the visible window in the DOM.
   * @param {Array<{ path: string, name: string }>} files
   * @param {number} activeIndex
   */
  setFiles(files, activeIndex = 0) {
    this.files = files || [];
    this.currentIndex = activeIndex;
    this.virtualized = this.files.length > 48;
    this.windowStart = -1;
    this.windowEnd = -1;

    if (!this.track) return;

    this.observer.disconnect();
    this.track.innerHTML = '';
    this.items.clear();
    this.track.style.paddingLeft = '';
    this.track.style.paddingRight = '';
    this.track.style.scrollBehavior = this.virtualized ? 'auto' : '';

    if (this.files.length === 0) {
      this.hide();
      return;
    }

    if (this.virtualized) {
      this.scrollToIndex(this.currentIndex);
      return;
    }

    const fragment = document.createDocumentFragment();
    this.files.forEach((file, idx) => {
      const itemEl = this.createItem(idx);
      this.items.set(idx, itemEl);
      this.observer.observe(itemEl);
      fragment.appendChild(itemEl);
    });

    this.track.appendChild(fragment);
    this.scrollToIndex(this.currentIndex);
  }

  /**
   * Mount only the thumbnails near the scroll position.
   * @param {number|null} focusIndex
   */
  renderWindow(focusIndex = null) {
    if (!this.virtualized || !this.track) return;

    const stride = this.itemStride;
    const total = this.files.length;
    const view = this.track.clientWidth || 640;
    const buffer = 8;
    const visible = Math.ceil(view / stride) + buffer * 2;
    const anchor = focusIndex == null ? Math.floor(this.track.scrollLeft / stride) : focusIndex;
    const start = Math.max(0, anchor - buffer);
    const end = Math.min(total, start + visible);

    if (focusIndex == null && this.windowStart === start && this.windowEnd === end && this.items.size > 0) {
      return;
    }

    this.windowStart = start;
    this.windowEnd = end;

    for (const [idx, el] of this.items) {
      if (idx < start || idx >= end) {
        this.observer.unobserve(el);
        el.remove();
        this.items.delete(idx);
      }
    }

    this.track.style.paddingLeft = `${start * stride}px`;
    this.track.style.paddingRight = `${Math.max(0, total - end) * stride}px`;

    const ordered = [];
    for (let idx = start; idx < end; idx++) {
      let el = this.items.get(idx);
      if (!el) {
        el = this.createItem(idx);
        this.items.set(idx, el);
        this.observer.observe(el);
      } else if (idx === this.currentIndex) {
        el.classList.add('active');
      }
      ordered.push(el);
    }

    for (let i = 0; i < ordered.length; i++) {
      if (this.track.children[i] !== ordered[i]) {
        this.track.insertBefore(ordered[i], this.track.children[i] || null);
      }
    }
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
      if (this.files[index]?.path !== file.path) return;
      if (itemEl.dataset.index !== String(index)) return;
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
      const message = String(err?.message || '');
      if (/\(404[:\s]/i.test(message) || /Thumbnail okunamadı:\s*404/i.test(message) || /Dosya bulunamadı/i.test(message)) {
        itemEl.dataset.missing = 'true';
        this.onMissing?.(file.path);
      }
    }
  }

  /**
   * Update active selection without rebuilding DOM
   * @param {number} newIndex 
   */
  setActiveIndex(newIndex) {
    if (this.currentIndex === newIndex) return;
    if (newIndex < 0 || newIndex >= this.files.length) return;

    const oldEl = this.items.get(this.currentIndex);
    if (oldEl) oldEl.classList.remove('active');

    this.currentIndex = newIndex;
    this.scrollToIndex(newIndex);

    const newEl = this.items.get(newIndex);
    if (newEl) newEl.classList.add('active');
  }

  scrollToIndex(index) {
    if (this.virtualized && this.track) {
      this.renderWindow(index);
      const stride = this.itemStride;
      const view = this.track.clientWidth || 640;
      const left = Math.max(0, index * stride - (view - stride) / 2);
      if (Math.abs(this.track.scrollLeft - left) > 1) {
        this.track.scrollLeft = left;
      }
      this.renderWindow();
      return;
    }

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
