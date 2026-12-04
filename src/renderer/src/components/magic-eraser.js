/**
 * Vuno Vision - AI Magic Eraser Component
 * Step 14 / 2026+: Interactive Mask Painting, Circular Reticle, and Inpainting Controller
 */

import { MagicEraserEngine } from '../core/magic-eraser-engine.js';
import { t, watchLanguage } from '../core/i18n.js';

export class MagicEraser {
  /**
   * @param {HTMLElement} container 
   * @param {import('../core/viewport.js').CanvasViewport} viewport 
   * @param {function} [onApply] (newBitmap) => void
   */
  constructor(container, viewport, onApply) {
    this.container = container;
    this.viewport = viewport;
    this.onApply = onApply;

    this.isOpen = false;
    this.isProcessing = false;
    this.isPainting = false;
    this.toolMode = 'brush'; // 'brush' | 'eraser'
    this.brushSize = 35; // px

    // In-memory full-resolution mask canvas (matching source image dimensions)
    this.maskCanvas = document.createElement('canvas');
    this.maskCtx = this.maskCanvas.getContext('2d', { willReadFrequently: true });

    // Last pointer coordinates in image space
    this.lastImgPt = null;

    this.buildDOM();
    this.bindEvents();
    watchLanguage(this.container, () => {
      if (this.btnApplyText && !this.isProcessing) this.btnApplyText.textContent = t('eraser.remove');
    });
  }

  buildDOM() {
    this.container.innerHTML = `
      <div class="magic-eraser-overlay" id="eraser-overlay" style="display: none;">
        <!-- Canvas for live screen-space brush mask rendering -->
        <canvas class="magic-eraser-screen-canvas" id="eraser-screen-canvas"></canvas>

        <!-- Circular custom brush cursor follower -->
        <div class="magic-eraser-reticle" id="eraser-reticle"></div>

        <!-- Floating Glass Tool Bar -->
        <div class="magic-eraser-toolbar" id="eraser-toolbar">
          <div class="eraser-tool-brand">
            <svg viewBox="0 0 24 24" class="magic-wand-icon">
              <path d="M7.5 5.6L5 7l1.4-2.5L5 2l2.5 1.4L10 2 8.6 4.5 10 7 7.5 5.6z"/>
              <path d="M19 14.5L16.5 16l1.4-2.5L16.5 11l2.5 1.4L21.5 11 20.1 13.5 21.5 16 19 14.5z"/>
              <line x1="2" y1="22" x2="15.5" y2="8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span class="eraser-tool-title" data-i18n="eraser.title">Akıllı silgi</span>
          </div>

          <div class="eraser-divider"></div>

          <!-- Brush / Eraser Mode -->
          <div class="eraser-mode-group">
            <button type="button" class="eraser-pill-btn active" id="btn-mode-brush" data-i18n-title="eraser.brushTip" title="Kaldırılacak yeri işaretle">
              <svg viewBox="0 0 24 24"><path d="M18 13.5L15.5 16 9 9.5 11.5 7z"/><path d="M4 20h4l10.5-10.5-4-4L4 16z"/></svg>
              <span data-i18n="eraser.brush">Fırça</span>
            </button>
            <button type="button" class="eraser-pill-btn" id="btn-mode-eraser" data-i18n-title="eraser.fixTip" title="Maskeyi silgiyle düzelt">
              <svg viewBox="0 0 24 24"><path d="M19 11l-8-8-8.5 8.5a2.12 2.12 0 0 0 0 3L6 18h12l3-3a2.12 2.12 0 0 0 0-3z"/></svg>
              <span data-i18n="eraser.fix">Düzelt</span>
            </button>
          </div>

          <div class="eraser-divider"></div>

          <!-- Brush Size Slider -->
          <div class="eraser-size-group">
            <span class="eraser-size-label" data-i18n="eraser.size">Boyut</span>
            <input type="range" class="eraser-slider" id="eraser-size-slider" min="8" max="140" value="35">
            <span class="eraser-size-val" id="eraser-size-val">35px</span>
          </div>

          <div class="eraser-divider"></div>

          <!-- Action Buttons -->
          <div class="eraser-actions">
            <button type="button" class="eraser-btn btn-clear" id="btn-clear-mask" data-i18n="eraser.clear" data-i18n-title="eraser.clear" title="Maskeyi temizle">
              Maskeyi temizle
            </button>
            <button type="button" class="eraser-btn btn-apply" id="btn-apply-inpaint">
              <svg viewBox="0 0 24 24" class="sparkle-icon"><path d="M12 2L9.5 8.5 3 11l6.5 2.5L12 20l2.5-6.5L21 11l-6.5-2.5z"/></svg>
              <span id="btn-apply-text" data-i18n="eraser.remove">Nesneyi kaldır</span>
            </button>
            <button type="button" class="eraser-btn btn-cancel" id="btn-close-eraser" title="Kapat (ESC)">&times;</button>
          </div>
        </div>
      </div>
    `;

    this.overlay = this.container.querySelector('#eraser-overlay');
    this.screenCanvas = this.container.querySelector('#eraser-screen-canvas');
    this.screenCtx = this.screenCanvas.getContext('2d');
    this.reticle = this.container.querySelector('#eraser-reticle');
    this.toolbar = this.container.querySelector('#eraser-toolbar');

    this.btnModeBrush = this.container.querySelector('#btn-mode-brush');
    this.btnModeEraser = this.container.querySelector('#btn-mode-eraser');
    this.sizeSlider = this.container.querySelector('#eraser-size-slider');
    this.sizeVal = this.container.querySelector('#eraser-size-val');

    this.btnClearMask = this.container.querySelector('#btn-clear-mask');
    this.btnApply = this.container.querySelector('#btn-apply-inpaint');
    this.btnApplyText = this.container.querySelector('#btn-apply-text');
    this.btnClose = this.container.querySelector('#btn-close-eraser');
  }

  bindEvents() {
    this.btnClose?.addEventListener('click', () => this.close());
    this.btnClearMask?.addEventListener('click', () => this.clearMask());
    this.btnApply?.addEventListener('click', () => this.applyInpaint());

    // Mode switching
    this.btnModeBrush?.addEventListener('click', () => {
      this.toolMode = 'brush';
      this.btnModeBrush.classList.add('active');
      this.btnModeEraser?.classList.remove('active');
      this.updateReticle();
    });

    this.btnModeEraser?.addEventListener('click', () => {
      this.toolMode = 'eraser';
      this.btnModeEraser.classList.add('active');
      this.btnModeBrush?.classList.remove('active');
      this.updateReticle();
    });

    // Brush size slider
    this.sizeSlider?.addEventListener('input', (e) => {
      this.brushSize = parseInt(e.target.value, 10) || 35;
      if (this.sizeVal) this.sizeVal.textContent = `${this.brushSize}px`;
      this.updateReticle();
    });

    // Pointer events on overlay canvas
    this.screenCanvas?.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
    window.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    window.addEventListener('pointerup', () => this.handlePointerUp());

    // Hide reticle when hovering toolbar controls
    this.toolbar?.addEventListener('pointerenter', () => {
      if (this.reticle) this.reticle.style.display = 'none';
    });
    this.toolbar?.addEventListener('pointerleave', () => {
      if (this.reticle && this.isOpen) this.reticle.style.display = 'block';
    });

    this.screenCanvas?.addEventListener('pointerenter', () => {
      if (this.reticle && this.isOpen) this.reticle.style.display = 'block';
    });
    this.screenCanvas?.addEventListener('pointerleave', () => {
      if (this.reticle && !this.isPainting) this.reticle.style.display = 'none';
    });

    // Sync screen canvas redraw when viewport transforms (zoom / pan)
    this.viewport.onStateChange(() => {
      if (this.isOpen) {
        this.renderScreenMask();
      }
    });
  }

  updateReticle() {
    if (!this.reticle) return;
    this.reticle.style.width = `${this.brushSize}px`;
    this.reticle.style.height = `${this.brushSize}px`;
    if (this.toolMode === 'eraser') {
      this.reticle.style.borderColor = 'rgba(255, 255, 255, 0.9)';
      this.reticle.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
    } else {
      this.reticle.style.borderColor = 'rgba(244, 63, 94, 0.95)';
      this.reticle.style.backgroundColor = 'rgba(244, 63, 94, 0.25)';
    }
  }

  getCanvasPoint(clientX, clientY) {
    const rect = this.viewport.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  handlePointerDown(e) {
    if (!this.isOpen || this.isProcessing || e.button !== 0) return;
    this.isPainting = true;

    const pt = this.getCanvasPoint(e.clientX, e.clientY);
    const imgPt = this.viewport.screenToImagePoint(pt.x, pt.y);
    this.lastImgPt = imgPt;

    this.drawStrokeToMask(imgPt.x, imgPt.y, imgPt.x, imgPt.y);
    this.renderScreenMask();
  }

  handlePointerMove(e) {
    if (!this.isOpen) return;

    // Move reticle follower to exact cursor location
    if (this.reticle) {
      this.reticle.style.display = 'block';
      this.reticle.style.left = `${e.clientX}px`;
      this.reticle.style.top = `${e.clientY}px`;
    }

    if (!this.isPainting || !this.lastImgPt) return;

    const pt = this.getCanvasPoint(e.clientX, e.clientY);
    const imgPt = this.viewport.screenToImagePoint(pt.x, pt.y);
    this.drawStrokeToMask(this.lastImgPt.x, this.lastImgPt.y, imgPt.x, imgPt.y);
    this.lastImgPt = imgPt;

    this.renderScreenMask();
  }

  handlePointerUp() {
    this.isPainting = false;
    this.lastImgPt = null;
  }

  /**
   * Draw stroke in master image coordinate space
   */
  drawStrokeToMask(x0, y0, x1, y1) {
    const ctx = this.maskCtx;
    const scale = this.viewport.scale || 1;
    const radius = (this.brushSize / scale) / 2;

    if (this.toolMode === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0, 0, 0, 1)';
      ctx.fillStyle = 'rgba(0, 0, 0, 1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(255, 255, 255, 1)';
      ctx.fillStyle = 'rgba(255, 255, 255, 1)';
    }

    // Explicit circle at starting point guarantees instant visual feedback on click
    ctx.beginPath();
    ctx.arc(x0, y0, radius, 0, Math.PI * 2);
    ctx.fill();

    if (x0 !== x1 || y0 !== y1) {
      ctx.beginPath();
      ctx.arc(x1, y1, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = Math.max(1, this.brushSize / scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  /**
   * Render mask onto the screen canvas projected through the viewport affine transform
   */
  renderScreenMask() {
    if (!this.viewport || !this.viewport.image) return;

    const dpr = this.viewport.dpr || window.devicePixelRatio || 1;
    const cssW = this.viewport.cssWidth;
    const cssH = this.viewport.cssHeight;

    if (this.screenCanvas.width !== Math.round(cssW * dpr) || this.screenCanvas.height !== Math.round(cssH * dpr)) {
      this.screenCanvas.width = Math.round(cssW * dpr);
      this.screenCanvas.height = Math.round(cssH * dpr);
      this.screenCanvas.style.width = `${cssW}px`;
      this.screenCanvas.style.height = `${cssH}px`;
    }

    const sCtx = this.screenCtx;
    sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sCtx.clearRect(0, 0, cssW, cssH);

    const { width: EW, height: EH, cropX, cropY, cropW, cropH } = this.viewport.getEffectiveDimensions();
    const { rotation, flipX, flipY, straighten } = this.viewport.editState;
    const CX = cropX + cropW / 2;
    const CY = cropY + cropH / 2;

    sCtx.save();

    // 1. Viewport pan and zoom
    sCtx.translate(this.viewport.offsetX, this.viewport.offsetY);
    sCtx.scale(this.viewport.scale, this.viewport.scale);

    // 2. Output frame center
    sCtx.translate(EW / 2, EH / 2);

    // 3. Rotation + straighten
    const totalAngleRad = ((rotation + straighten) * Math.PI) / 180;
    if (totalAngleRad !== 0) {
      sCtx.rotate(totalAngleRad);
    }

    // 4. Flip
    if (flipX || flipY) {
      sCtx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    }

    // 5. Center of crop box
    sCtx.translate(-CX, -CY);

    // 6. Draw glowing neon coral-pink mask
    sCtx.save();
    sCtx.drawImage(this.maskCanvas, 0, 0);
    sCtx.globalCompositeOperation = 'source-in';
    sCtx.fillStyle = 'rgba(244, 63, 94, 0.55)';
    sCtx.fillRect(0, 0, this.maskCanvas.width, this.maskCanvas.height);
    sCtx.restore();

    sCtx.restore();
  }

  clearMask() {
    this.maskCtx.clearRect(0, 0, this.maskCanvas.width, this.maskCanvas.height);
    this.renderScreenMask();
  }

  open() {
    if (!this.viewport || !this.viewport.image || !this.viewport.image.bitmap) return;
    this.isOpen = true;
    this.isProcessing = false;
    this.isPainting = false;

    // Initialize mask canvas dimensions to master image dimensions
    const W = this.viewport.image.width || this.viewport.image.bitmap.width;
    const H = this.viewport.image.height || this.viewport.image.bitmap.height;
    this.maskCanvas.width = W;
    this.maskCanvas.height = H;
    this.clearMask();

    if (this.overlay) {
      this.overlay.style.display = 'block';
    }

    if (this.reticle) {
      this.reticle.style.display = 'none';
    }

    this.updateReticle();
    this.renderScreenMask();
  }

  close() {
    this.isOpen = false;
    this.isProcessing = false;
    this.isPainting = false;
    if (this.overlay) {
      this.overlay.style.display = 'none';
    }
    if (this.reticle) {
      this.reticle.style.display = 'none';
    }
  }

  async applyInpaint() {
    if (!this.viewport || !this.viewport.image || !this.viewport.image.bitmap) return;
    this.isProcessing = true;

    if (this.btnApply) {
      this.btnApply.disabled = true;
      if (this.btnApplyText) this.btnApplyText.textContent = t('eraser.working');
      this.btnApply.classList.add('loading');
    }

    try {
      const sourceBitmap = this.viewport.image.bitmap;
      const newBitmap = await MagicEraserEngine.inpaint(sourceBitmap, this.maskCanvas);

      this.clearMask();

      if (typeof this.onApply === 'function') {
        this.onApply(newBitmap);
      }

      this.close();
    } catch (err) {
      console.error('Inpaint error:', err);
      alert(t('eraser.failed', { message: err.message }));
    } finally {
      this.isProcessing = false;
      if (this.btnApply) {
        this.btnApply.disabled = false;
        if (this.btnApplyText) this.btnApplyText.textContent = t('eraser.remove');
        this.btnApply.classList.remove('loading');
      }
    }
  }
}
