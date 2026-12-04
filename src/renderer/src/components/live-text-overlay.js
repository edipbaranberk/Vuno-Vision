/**
 * Vuno Vision - Live Text / Windows Native OCR Overlay Engine
 * Provides interactive on-canvas text selection, word highlighting,
 * full text drawer, and 1-click clipboard copying.
 */
import { t, watchLanguage } from '../core/i18n.js';

export class LiveTextOverlay {
  constructor({ viewport, api, onToast }) {
    this.viewport = viewport;
    this.api = api;
    this.onToast = onToast;

    this.isOpen = false;
    this.isScanning = false;
    this.currentData = null; // { text, lineCount, lines }
    this.selectedWords = new Set();
    this.activeFilePath = null;

    // DOM containers
    this.container = null;
    this.drawer = null;
    this.scanningPill = null;

    // Bind viewport update listener for zoom/pan syncing
    this.onViewportUpdate = () => {
      if (this.isOpen && this.currentData) {
        this.updateWordTransforms();
      }
    };

    this.initDOM();
    watchLanguage(this.drawer);
    watchLanguage(this.scanningPill);
  }

  initDOM() {
    // 1. Overlay container for word highlight bounding boxes
    this.container = document.createElement('div');
    this.container.className = 'live-text-overlay';
    this.container.id = 'live-text-overlay';
    this.container.style.display = 'none';

    // 2. Scanning indicator
    this.scanningPill = document.createElement('div');
    this.scanningPill.className = 'live-text-scanning';
    this.scanningPill.innerHTML = `
      <div class="live-text-pulse"></div>
      <span data-i18n="ocr.scanning">Metin aranıyor...</span>
    `;
    this.scanningPill.style.display = 'none';

    // 3. Floating Text Drawer
    this.drawer = document.createElement('div');
    this.drawer.className = 'live-text-drawer';
    this.drawer.id = 'live-text-drawer';
    this.drawer.style.display = 'none';
    this.drawer.innerHTML = `
      <div class="live-text-drawer-header">
        <div class="live-text-title">
          <svg viewBox="0 0 24 24"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>
          <span data-i18n="ocr.title">Canlı metin</span>
          <span class="live-text-badge" id="live-text-count">0 Kelime</span>
        </div>
        <button class="live-text-close-btn" id="live-text-close" title="Kapat (ESC)">
          <svg viewBox="0 0 12 12"><line x1="2" y1="2" x2="10" y2="10"/><line x1="10" y1="2" x2="2" y2="10"/></svg>
        </button>
      </div>
      <div class="live-text-content" id="live-text-content"></div>
      <div class="live-text-actions">
        <button class="live-text-copy-btn" id="live-text-copy-all">
          <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          <span data-i18n="ocr.copyAll">Tüm metni kopyala</span>
        </button>
      </div>
    `;

    const viewportContainer = document.getElementById('viewport-container');
    if (viewportContainer) {
      viewportContainer.appendChild(this.container);
      viewportContainer.appendChild(this.scanningPill);
      viewportContainer.appendChild(this.drawer);
    }

    // Attach drawer listeners
    const closeBtn = this.drawer.querySelector('#live-text-close');
    closeBtn?.addEventListener('click', () => this.close());

    const copyAllBtn = this.drawer.querySelector('#live-text-copy-all');
    copyAllBtn?.addEventListener('click', () => this.copyAllText());

    // Connect viewport sync
    this.viewport.onStateChange(this.onViewportUpdate);
  }

  /**
   * Toggle OCR scanning and overlay
   */
  async toggle(filePath) {
    if (this.isOpen) {
      this.close();
      return false;
    } else {
      await this.scan(filePath);
      return this.isOpen;
    }
  }

  /**
   * Run OCR on the current image
   */
  async scan(filePath) {
    if (!filePath || !this.api) return;
    this.activeFilePath = filePath;
    this.isOpen = true;
    this.isScanning = true;

    this.container.style.display = 'block';
    this.scanningPill.style.display = 'flex';
    this.container.innerHTML = '';
    this.selectedWords.clear();

    try {
      let buffer = null;
      // If HEIC or SVG or edited, create PNG buffer from canvas image
      const isHeic = filePath.toLowerCase().endsWith('.heic') || filePath.toLowerCase().endsWith('.heif');
      const isSvg = filePath.toLowerCase().endsWith('.svg');
      const hasEdits = this.viewport.editState && this.viewport.editState.hasModifications && this.viewport.editState.hasModifications();

      if ((isHeic || isSvg || hasEdits) && this.viewport.image && this.viewport.image.bitmap) {
        const off = document.createElement('canvas');
        off.width = this.viewport.image.width;
        off.height = this.viewport.image.height;
        const ctx = off.getContext('2d');
        ctx.drawImage(this.viewport.image.bitmap, 0, 0);
        const blob = await new Promise(r => off.toBlob(r, 'image/png'));
        if (blob) {
          buffer = await blob.arrayBuffer();
        }
      }

      const res = await this.api.recognizeText({ filePath, buffer });
      this.scanningPill.style.display = 'none';
      this.isScanning = false;

      if (!res.success) {
        throw new Error(res.error || 'Metin okunamadı.');
      }

      this.currentData = res;

      if (!res.lines || res.lines.length === 0 || !res.text || res.text.trim().length === 0) {
        if (this.onToast) this.onToast(t('ocr.none'));
        this.close();
        return;
      }

      // Render word boxes and drawer
      this.renderWords(res.lines);
      this.renderDrawer(res);

      if (this.onToast) {
        const count = res.lines.reduce((acc, l) => acc + (l.words ? l.words.length : 0), 0);
        this.onToast(t('ocr.found', { count }));
      }

    } catch (err) {
      this.scanningPill.style.display = 'none';
      this.isScanning = false;
      this.close();
      if (this.onToast) this.onToast(err.message || t('ocr.error'));
    }
  }

  /**
   * Render interactive highlight boxes over canvas
   */
  renderWords(lines) {
    this.container.innerHTML = '';
    const frag = document.createDocumentFragment();

    lines.forEach((line) => {
      if (!line.words) return;
      line.words.forEach((word) => {
        const el = document.createElement('div');
        el.className = 'live-text-word';
        el.textContent = word.text;
        el.dataset.text = word.text;
        el.dataset.x = word.box.x;
        el.dataset.y = word.box.y;
        el.dataset.w = word.box.width;
        el.dataset.h = word.box.height;
        el.title = word.text;

        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this.copySingleWord(word.text, el);
        });

        frag.appendChild(el);
      });
    });

    this.container.appendChild(frag);
    this.updateWordTransforms();
  }

  /**
   * Synchronize position and scale of all word boxes with viewport pan/zoom
   */
  updateWordTransforms() {
    if (!this.container) return;
    const wordEls = this.container.children;
    const scale = this.viewport.scale || 1.0;

    for (let i = 0; i < wordEls.length; i++) {
      const el = wordEls[i];
      const imgX = parseFloat(el.dataset.x);
      const imgY = parseFloat(el.dataset.y);
      const imgW = parseFloat(el.dataset.w);
      const imgH = parseFloat(el.dataset.h);

      const screenPt = this.viewport.imageToScreenPoint(imgX, imgY);
      const screenW = imgW * scale;
      const screenH = imgH * scale;

      el.style.transform = `translate(${screenPt.x}px, ${screenPt.y}px)`;
      el.style.width = `${Math.max(12, screenW)}px`;
      el.style.height = `${Math.max(10, screenH)}px`;
      el.style.fontSize = `${Math.max(9, screenH * 0.75)}px`;
    }
  }

  /**
   * Display floating text drawer with complete text
   */
  renderDrawer(data) {
    const contentEl = this.drawer.querySelector('#live-text-content');
    const countEl = this.drawer.querySelector('#live-text-count');

    let totalWords = 0;
    if (contentEl) {
      contentEl.innerHTML = '';
      data.lines.forEach((l) => {
        totalWords += l.words ? l.words.length : 0;
        const lineEl = document.createElement('div');
        lineEl.className = 'live-text-line-item';
        lineEl.textContent = l.text;
        lineEl.title = l.text;
        lineEl.addEventListener('dblclick', () => {
          navigator.clipboard.writeText(l.text);
          if (this.onToast) this.onToast(t('ocr.lineCopied', { text: l.text.slice(0, 40) }));
        });
        contentEl.appendChild(lineEl);
      });
    }

    if (countEl) {
      countEl.textContent = t('ocr.words', { count: totalWords });
    }

    this.drawer.style.display = 'flex';
  }

  /**
   * Copy a single word
   */
  async copySingleWord(text, el) {
    try {
      await navigator.clipboard.writeText(text);
      if (el) {
        el.classList.add('copied');
        setTimeout(() => el.classList.remove('copied'), 800);
      }
      if (this.onToast) this.onToast(t('ocr.copied', { text }));
    } catch (_) {
      if (this.onToast) this.onToast(t('ocr.copyFailed'));
    }
  }

  /**
   * Copy all recognized text to clipboard
   */
  async copyAllText() {
    if (!this.currentData || !this.currentData.text) return;
    try {
      await navigator.clipboard.writeText(this.currentData.text);
      if (this.onToast) this.onToast(t('ocr.allCopied'));
    } catch (_) {
      if (this.onToast) this.onToast(t('ocr.allFailed'));
    }
  }

  /**
   * Close and hide Live Text overlay
   */
  close() {
    this.isOpen = false;
    this.isScanning = false;
    this.currentData = null;
    this.activeFilePath = null;
    if (this.container) {
      this.container.style.display = 'none';
      this.container.innerHTML = '';
    }
    if (this.scanningPill) {
      this.scanningPill.style.display = 'none';
    }
    if (this.drawer) {
      this.drawer.style.display = 'none';
    }
  }
}
