/**
 * Vuno Vision - Side-by-Side Comparison Engine & View
 * Displays 2 or more images side-by-side with synchronized zoom & pan,
 * Best Shot recommendation badges, technical metadata overlays,
 * and safe individual Recycle Bin actions.
 */

import { t, watchLanguage } from '../core/i18n.js';

export class ComparisonView {
  /**
   * @param {HTMLElement} container 
   * @param {object} imageLoader 
   * @param {Function} onTrashRequested - callback(filePath)
   * @param {Function} onOpenInViewer - callback(filePath)
   */
  constructor(container, imageLoader, onTrashRequested = null, onOpenInViewer = null) {
    this.container = container;
    this.imageLoader = imageLoader;
    this.onTrashRequested = onTrashRequested;
    this.onOpenInViewer = onOpenInViewer;

    this.isOpen = false;
    this.activeGroup = null;
    this.panels = []; // Array<{ canvas, ctx, image, scale, offsetX, offsetY, fitScale, file, container }>
    this.syncTransform = true; // Synchronized zoom & pan enabled by default

    this.initDOM();
  }

  initDOM() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'comparison-overlay';
    this.overlay.style.display = 'none';

    this.overlay.innerHTML = `
      <div class="comparison-header">
        <div class="comparison-title-box">
          <div class="comparison-badge" id="comp-type-badge" data-i18n="cmp.badge">Karşılaştırma</div>
          <h3 class="comparison-title" id="comp-title" data-i18n="cmp.title">Yan yana karşılaştır</h3>
          <span class="comparison-subtitle" id="comp-subtitle">2 görsel</span>
        </div>
        
        <div class="comparison-toolbar">
          <button type="button" class="comp-tool-btn active" id="comp-sync-toggle" data-i18n-title="cmp.syncTip" title="Yakınlaştırma ve kaydırmayı birlikte tut">
            <svg viewBox="0 0 24 24"><path d="M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/><path d="M12 20v3l4-4-4-4v3a6 6 0 0 1-6-6h-2a8 8 0 0 0 8 8z"/></svg>
            <span class="btn-text" data-i18n="cmp.sync">Senkron</span>
          </button>
          <div class="comp-divider"></div>
          <button type="button" class="comp-tool-btn" id="comp-zoom-in" data-i18n-title="hud.zoomIn" title="Yakınlaştır">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
          </button>
          <div class="comp-zoom-label" id="comp-zoom-label">100%</div>
          <button type="button" class="comp-tool-btn" id="comp-zoom-out" data-i18n-title="hud.zoomOut" title="Uzaklaştır">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
          </button>
          <button type="button" class="comp-tool-btn" id="comp-fit" data-i18n-title="hud.fit" title="Pencereye sığdır">
            <svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
          </button>
          <button type="button" class="comp-tool-btn" id="comp-actual" data-i18n-title="hud.actual" title="Gerçek boyut">
            <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="2" r="2"/></svg>
          </button>
          <div class="comp-divider"></div>
          <button type="button" class="comp-tool-btn comp-close-btn" id="comp-close" data-i18n-title="common.closeEsc" title="Kapat">
            <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>

      <div class="comparison-stage" id="comp-stage"></div>
    `;

    this.container.appendChild(this.overlay);
    watchLanguage(this.overlay);

    // Elements
    this.btnSync = this.overlay.querySelector('#comp-sync-toggle');
    this.btnZoomIn = this.overlay.querySelector('#comp-zoom-in');
    this.btnZoomOut = this.overlay.querySelector('#comp-zoom-out');
    this.btnFit = this.overlay.querySelector('#comp-fit');
    this.btnActual = this.overlay.querySelector('#comp-actual');
    this.btnClose = this.overlay.querySelector('#comp-close');
    this.zoomLabel = this.overlay.querySelector('#comp-zoom-label');
    this.stage = this.overlay.querySelector('#comp-stage');
    this.typeBadge = this.overlay.querySelector('#comp-type-badge');
    this.title = this.overlay.querySelector('#comp-title');
    this.subtitle = this.overlay.querySelector('#comp-subtitle');

    // Event handlers
    this.btnSync.addEventListener('click', () => {
      this.syncTransform = !this.syncTransform;
      this.btnSync.classList.toggle('active', this.syncTransform);
    });

    this.btnZoomIn.addEventListener('click', () => this.stepZoom(1.2));
    this.btnZoomOut.addEventListener('click', () => this.stepZoom(1 / 1.2));
    this.btnFit.addEventListener('click', () => this.fitAll());
    this.btnActual.addEventListener('click', () => this.actualSizeAll());
    this.btnClose.addEventListener('click', () => this.close());

    // Window resize observer
    this.resizeObserver = new ResizeObserver(() => {
      if (this.isOpen) {
        this.resizePanels();
      }
    });
    this.resizeObserver.observe(this.stage);
  }

  /**
   * Open comparison view for a specific group of files
   * @param {object} group - { type, categoryTitle, files: Array<{ path, name, size, width, height, isRecommended, recommendReason }> }
   */
  async open(group) {
    if (!group || !Array.isArray(group.files) || group.files.length < 2) return;

    this.activeGroup = group;
    this.isOpen = true;
    this.overlay.style.display = 'flex';

    if (this.typeBadge) {
      this.typeBadge.textContent = group.badgeText || t('cmp.badge');
      this.typeBadge.className = `comparison-badge type-${group.type || 'exact'}`;
    }
    if (this.title) {
      this.title.textContent = group.type === 'exact' ? t('sg.catExact') : group.type === 'visual' ? t('sg.catVisual') : group.type === 'similar' ? t('sg.catSimilar') : (group.categoryTitle || t('cmp.title'));
    }
    if (this.subtitle) {
      this.subtitle.textContent = t('cmp.count', { count: group.files.length });
    }

    this.stage.innerHTML = '';
    this.panels = [];

    // Limit side-by-side view to 4 items for clear visibility
    const visibleFiles = group.files.slice(0, 4);

    for (let i = 0; i < visibleFiles.length; i++) {
      const file = visibleFiles[i];
      const panelEl = document.createElement('div');
      panelEl.className = 'comp-panel';
      if (file.isRecommended) {
        panelEl.classList.add('recommended-panel');
      }

      panelEl.innerHTML = `
        <div class="comp-panel-header">
          <div class="comp-header-info">
            <div class="comp-badges-row">
              ${file.isRecommended ? `<span class="comp-best-badge" title="${file.recommendReason || t('sg.bestScore')}">★ ${t('sg.recommended')}</span>` : ''}
              <span class="comp-ext-badge">${(file.ext || '').replace('.', '').toUpperCase()}</span>
            </div>
            <span class="comp-file-name" title="${file.path}">${file.name}</span>
            <div class="comp-file-meta">
              <span class="comp-meta-dims">${file.width && file.height ? `${file.width} × ${file.height}` : '-'}</span>
              <span class="comp-dot">•</span>
              <span class="comp-meta-size">${this.formatBytes(file.size)}</span>
            </div>
          </div>
          <div class="comp-panel-actions">
            <button type="button" class="comp-action-btn btn-trash" title="${t('sg.trashShort')}">
              <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
            <button type="button" class="comp-action-btn btn-view" title="${t('sg.openViewer')}">
              <svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </div>
        </div>

        <div class="comp-canvas-wrapper">
          <canvas class="comp-canvas"></canvas>
          <div class="comp-spinner"></div>
        </div>
      `;

      this.stage.appendChild(panelEl);

      const canvas = panelEl.querySelector('.comp-canvas');
      const spinner = panelEl.querySelector('.comp-spinner');
      const wrapper = panelEl.querySelector('.comp-canvas-wrapper');
      const btnTrash = panelEl.querySelector('.btn-trash');
      const btnView = panelEl.querySelector('.btn-view');

      btnTrash.addEventListener('click', () => {
        if (typeof this.onTrashRequested === 'function') {
          this.onTrashRequested(file.path, file);
        }
      });

      btnView.addEventListener('click', () => {
        this.close();
        if (typeof this.onOpenInViewer === 'function') {
          this.onOpenInViewer(file.path);
        }
      });

      const panelState = {
        index: i,
        file,
        container: wrapper,
        canvas,
        ctx: canvas.getContext('2d', { alpha: true }),
        image: null,
        spinner,
        scale: 1.0,
        offsetX: 0,
        offsetY: 0,
        fitScale: 1.0,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0,
        lastOffsetX: 0,
        lastOffsetY: 0,
      };

      this.panels.push(panelState);
      this.setupPanelEvents(panelState);
    }

    // Load images in parallel
    await Promise.all(
      this.panels.map(async (panel) => {
        try {
          let loaded = null;
          if (this.imageLoader && typeof this.imageLoader.load === 'function') {
            loaded = await this.imageLoader.load(panel.file.path);
          } else {
            // Native fallback
            const res = await fetch(`vuno://file/${encodeURI(panel.file.path.replace(/\\/g, '/'))}`);
            const blob = await res.blob();
            const bmp = await createImageBitmap(blob);
            loaded = { bitmap: bmp, width: bmp.width, height: bmp.height };
          }

          if (loaded && loaded.bitmap) {
            panel.image = loaded;
            // Update dimension label in panel header if previously unknown
            const dimsEl = panel.container.parentElement.querySelector('.comp-meta-dims');
            if (dimsEl) {
              dimsEl.textContent = `${loaded.width} × ${loaded.height}`;
            }
          }
        } catch (err) {
          console.error('Failed to load image in comparison:', err);
        } finally {
          if (panel.spinner) panel.spinner.style.display = 'none';
        }
      })
    );

    this.resizePanels();
    this.fitAll();
  }

  setupPanelEvents(panel) {
    const { container, canvas } = panel;

    // Wheel zoom
    container.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!panel.image) return;

      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;

      this.zoomPanelAt(panel, mouseX, mouseY, factor);

      if (this.syncTransform) {
        // Sync zoom factor to other panels
        for (const other of this.panels) {
          if (other !== panel && other.image) {
            this.syncPanelTransform(panel, other);
          }
        }
      }
      this.updateZoomLabel();
    }, { passive: false });

    // Drag pan
    container.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !panel.image) return;
      panel.isDragging = true;
      panel.dragStartX = e.clientX;
      panel.dragStartY = e.clientY;
      panel.lastOffsetX = panel.offsetX;
      panel.lastOffsetY = panel.offsetY;
      canvas.style.cursor = 'grabbing';
      container.setPointerCapture(e.pointerId);
    });

    container.addEventListener('pointermove', (e) => {
      if (!panel.isDragging || !panel.image) return;
      const dx = e.clientX - panel.dragStartX;
      const dy = e.clientY - panel.dragStartY;

      panel.offsetX = panel.lastOffsetX + dx;
      panel.offsetY = panel.lastOffsetY + dy;
      this.renderPanel(panel);

      if (this.syncTransform) {
        for (const other of this.panels) {
          if (other !== panel && other.image) {
            this.syncPanelTransform(panel, other);
          }
        }
      }
    });

    const endDrag = (e) => {
      if (panel.isDragging) {
        panel.isDragging = false;
        canvas.style.cursor = 'grab';
        try { container.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    };

    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);

    // Double click toggle Fit <-> 100%
    container.addEventListener('dblclick', (e) => {
      if (!panel.image) return;
      if (Math.abs(panel.scale - panel.fitScale) < 0.1) {
        this.zoomPanelTo(panel, 1.0);
      } else {
        this.fitPanel(panel);
      }

      if (this.syncTransform) {
        for (const other of this.panels) {
          if (other !== panel && other.image) {
            this.syncPanelTransform(panel, other);
          }
        }
      }
      this.updateZoomLabel();
    });
  }

  zoomPanelAt(panel, mouseX, mouseY, factor) {
    const oldScale = panel.scale;
    let newScale = Math.max(0.05, Math.min(32.0, oldScale * factor));

    const imgX = (mouseX - panel.offsetX) / oldScale;
    const imgY = (mouseY - panel.offsetY) / oldScale;

    panel.offsetX = mouseX - imgX * newScale;
    panel.offsetY = mouseY - imgY * newScale;
    panel.scale = newScale;

    this.renderPanel(panel);
  }

  zoomPanelTo(panel, targetScale) {
    const w = panel.canvas.width / (window.devicePixelRatio || 1);
    const h = panel.canvas.height / (window.devicePixelRatio || 1);
    this.zoomPanelAt(panel, w / 2, h / 2, targetScale / panel.scale);
  }

  syncPanelTransform(source, target) {
    if (!source.image || !target.image) return;
    // Relative zoom ratio
    const relativeScaleRatio = source.scale / source.fitScale;
    target.scale = target.fitScale * relativeScaleRatio;

    // Relative center point sync
    const srcW = source.canvas.width / (window.devicePixelRatio || 1);
    const srcH = source.canvas.height / (window.devicePixelRatio || 1);
    const tgtW = target.canvas.width / (window.devicePixelRatio || 1);
    const tgtH = target.canvas.height / (window.devicePixelRatio || 1);

    const relCenterX = (srcW / 2 - source.offsetX) / (source.image.width * source.scale);
    const relCenterY = (srcH / 2 - source.offsetY) / (source.image.height * source.scale);

    target.offsetX = tgtW / 2 - relCenterX * (target.image.width * target.scale);
    target.offsetY = tgtH / 2 - relCenterY * (target.image.height * target.scale);

    this.renderPanel(target);
  }

  resizePanels() {
    const dpr = window.devicePixelRatio || 1;
    for (const panel of this.panels) {
      const rect = panel.container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      panel.canvas.width = Math.round(rect.width * dpr);
      panel.canvas.height = Math.round(rect.height * dpr);
      panel.canvas.style.width = `${rect.width}px`;
      panel.canvas.style.height = `${rect.height}px`;

      if (panel.image) {
        this.fitPanel(panel);
      }
    }
  }

  fitPanel(panel) {
    if (!panel.image) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = panel.canvas.width / dpr;
    const cssH = panel.canvas.height / dpr;
    const imgW = panel.image.width;
    const imgH = panel.image.height;

    const scaleW = cssW / imgW;
    const scaleH = cssH / imgH;
    const fitScale = Math.min(scaleW, scaleH) * 0.95; // 5% padding

    panel.fitScale = fitScale;
    panel.scale = fitScale;
    panel.offsetX = (cssW - imgW * fitScale) / 2;
    panel.offsetY = (cssH - imgH * fitScale) / 2;

    this.renderPanel(panel);
  }

  fitAll() {
    for (const panel of this.panels) {
      this.fitPanel(panel);
    }
    this.updateZoomLabel();
  }

  actualSizeAll() {
    for (const panel of this.panels) {
      if (panel.image) {
        const dpr = window.devicePixelRatio || 1;
        const cssW = panel.canvas.width / dpr;
        const cssH = panel.canvas.height / dpr;
        panel.scale = 1.0;
        panel.offsetX = (cssW - panel.image.width) / 2;
        panel.offsetY = (cssH - panel.image.height) / 2;
        this.renderPanel(panel);
      }
    }
    this.updateZoomLabel();
  }

  stepZoom(factor) {
    for (const panel of this.panels) {
      if (panel.image) {
        const dpr = window.devicePixelRatio || 1;
        const cssW = panel.canvas.width / dpr;
        const cssH = panel.canvas.height / dpr;
        this.zoomPanelAt(panel, cssW / 2, cssH / 2, factor);
      }
    }
    this.updateZoomLabel();
  }

  renderPanel(panel) {
    if (!panel.ctx || !panel.image || !panel.image.bitmap) return;
    const { ctx, canvas, image, scale, offsetX, offsetY } = panel;
    const dpr = window.devicePixelRatio || 1;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.scale(dpr, dpr);
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    ctx.imageSmoothingEnabled = scale < 1.0;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(image.bitmap, 0, 0, image.width, image.height);
    ctx.restore();
  }

  updateZoomLabel() {
    if (this.panels.length > 0 && this.panels[0].image && this.zoomLabel) {
      const pct = Math.round((this.panels[0].scale / this.panels[0].fitScale) * 100);
      this.zoomLabel.textContent = `${pct}%`;
    }
  }

  formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(i > 1 ? 1 : 0)} ${sizes[i]}`;
  }

  close() {
    this.isOpen = false;
    this.overlay.style.display = 'none';
    this.stage.innerHTML = '';
    this.panels = [];
    this.activeGroup = null;
  }
}
