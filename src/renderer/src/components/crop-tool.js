/**
 * Vuno Vision - Non-Destructive Interactive Crop & Straighten Tool
 * Step 8: Multi-handle draggable crop box with rule-of-thirds grid, aspect ratio locks, and live straighten preview.
 */

import { EditState } from '../core/edit-state.js';
import { watchLanguage } from '../core/i18n.js';

export class CropTool {
  /**
   * @param {HTMLElement} container 
   * @param {import('../core/viewport.js').CanvasViewport} viewport 
   */
  constructor(container, viewport) {
    this.container = container;
    this.viewport = viewport;

    this.isOpen = false;
    this.initialState = null;
    this.workingState = null;
    this.aspectRatio = 'free'; // 'free', '1:1', '4:3', '3:2', '16:9'

    // Interaction drag state
    this.isDragging = false;
    this.dragTarget = null; // 'move', 'nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.cropStart = null;

    // Toolbar positioning & dragging state
    this.positionMode = 'bottom'; // 'bottom', 'top', 'custom'
    this.isToolbarDragging = false;
    this.tbStartX = 0;
    this.tbStartY = 0;
    this.tbInitialLeft = 0;
    this.tbInitialTop = 0;

    // Callbacks
    this.onApplyCallback = null;
    this.onCancelCallback = null;

    this.renderDom();
    this.bindEvents();
    watchLanguage(this.container);
  }

  renderDom() {
    this.container.className = 'crop-overlay-container';
    this.container.style.display = 'none';

    this.container.innerHTML = `
      <!-- Draggable Crop Box with Outer Backdrop Shadow -->
      <div class="crop-box" id="crop-box">
        <!-- 3x3 Rule-of-Thirds Grid Lines -->
        <div class="crop-grid-line crop-grid-h1"></div>
        <div class="crop-grid-line crop-grid-h2"></div>
        <div class="crop-grid-line crop-grid-v1"></div>
        <div class="crop-grid-line crop-grid-v2"></div>

        <!-- 4 Corner Handles -->
        <div class="crop-handle crop-handle-nw" data-handle="nw"></div>
        <div class="crop-handle crop-handle-ne" data-handle="ne"></div>
        <div class="crop-handle crop-handle-se" data-handle="se"></div>
        <div class="crop-handle crop-handle-sw" data-handle="sw"></div>

        <!-- 4 Edge Handles -->
        <div class="crop-handle crop-handle-n" data-handle="n"></div>
        <div class="crop-handle crop-handle-e" data-handle="e"></div>
        <div class="crop-handle crop-handle-s" data-handle="s"></div>
        <div class="crop-handle crop-handle-w" data-handle="w"></div>
      </div>

      <!-- Floating Glass Crop Toolbar -->
      <div class="crop-toolbar" id="crop-toolbar">
        <div class="crop-toolbar-drag-handle" id="crop-toolbar-drag" data-i18n-title="crop.drag" title="Sürükle / Taşı">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
            <path d="M9 5h2v2H9V5zm0 6h2v2H9v-2zm0 6h2v2H9v-2zm4-12h2v2h-2V5zm0 6h2v2h-2v-2zm0 6h2v2h-2v-2z"/>
          </svg>
        </div>

        <button type="button" class="crop-pos-toggle-btn" id="crop-switch-pos" data-i18n-title="crop.switchPos" title="Üst / Alt Konuma Taşı">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7 8l5-5 5 5M7 16l5 5 5-5M12 3v18"/>
          </svg>
        </button>

        <div class="crop-toolbar-divider"></div>

        <div class="crop-aspect-group">
          <button class="crop-aspect-btn active" data-ar="free" data-i18n="crop.free">Serbest</button>
          <button class="crop-aspect-btn" data-ar="1:1">1:1</button>
          <button class="crop-aspect-btn" data-ar="4:3">4:3</button>
          <button class="crop-aspect-btn" data-ar="3:2">3:2</button>
          <button class="crop-aspect-btn" data-ar="16:9">16:9</button>
        </div>

        <div class="crop-toolbar-divider"></div>

        <div class="crop-straighten-group">
          <span class="crop-str-label" data-i18n="crop.angle">Açı</span>
          <input type="range" class="crop-str-slider" id="crop-str-slider" min="-10" max="10" step="0.5" value="0">
          <span class="crop-str-val" id="crop-str-val">0.0°</span>
          <button class="crop-str-reset" id="crop-str-reset" data-i18n-title="crop.resetAngle" title="Açıyı sıfırla">⟲</button>
        </div>

        <div class="crop-toolbar-divider"></div>

        <div class="crop-actions">
          <button class="crop-action-btn crop-btn-cancel" id="crop-btn-cancel" data-i18n-title="crop.cancel" title="İptal">✕ <span data-i18n="crop.cancel">İptal</span></button>
          <button class="crop-action-btn crop-btn-apply" id="crop-btn-apply" data-i18n-title="crop.apply" title="Uygula">✓ <span data-i18n="crop.apply">Uygula</span></button>
        </div>
      </div>
    `;

    this.cropBox = this.container.querySelector('#crop-box');
    this.cropToolbar = this.container.querySelector('#crop-toolbar');
    this.tbDragHandle = this.container.querySelector('#crop-toolbar-drag');
    this.btnSwitchPos = this.container.querySelector('#crop-switch-pos');
    this.strSlider = this.container.querySelector('#crop-str-slider');
    this.strVal = this.container.querySelector('#crop-str-val');
    this.strReset = this.container.querySelector('#crop-str-reset');
    this.btnCancel = this.container.querySelector('#crop-btn-cancel');
    this.btnApply = this.container.querySelector('#crop-btn-apply');
    this.aspectBtns = this.container.querySelectorAll('.crop-aspect-btn');
  }

  bindEvents() {
    // Aspect ratio selection
    this.aspectBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.aspectBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.setAspectRatio(btn.dataset.ar);
      });
    });

    // Straighten slider live preview
    this.strSlider?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (this.strVal) this.strVal.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(1)}°`;
      if (this.workingState) {
        this.workingState.setStraighten(val);
        this.viewport.setEditState(this.workingState, false);
      }
    });

    this.strReset?.addEventListener('click', () => {
      if (this.strSlider) this.strSlider.value = 0;
      if (this.strVal) this.strVal.textContent = '0.0°';
      if (this.workingState) {
        this.workingState.setStraighten(0);
        this.viewport.setEditState(this.workingState, false);
      }
    });

    // Apply & Cancel
    this.btnApply?.addEventListener('click', () => this.apply());
    this.btnCancel?.addEventListener('click', () => this.cancel());

    // Switch position button (toggle Top / Bottom)
    this.btnSwitchPos?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.positionMode === 'top') {
        this.setPositionMode('bottom');
      } else if (this.positionMode === 'bottom') {
        this.setPositionMode('top');
      } else {
        const rect = this.cropToolbar.getBoundingClientRect();
        if (rect.top < window.innerHeight / 2) {
          this.setPositionMode('bottom');
        } else {
          this.setPositionMode('top');
        }
      }
    });

    // Freely drag the toolbar anywhere
    const onToolbarPointerDown = (e) => {
      if (e.target.closest('button, input, .crop-aspect-btn')) return;

      this.isToolbarDragging = true;
      this.tbStartX = e.clientX;
      this.tbStartY = e.clientY;

      const rect = this.cropToolbar.getBoundingClientRect();
      this.tbInitialLeft = rect.left;
      this.tbInitialTop = rect.top;

      this.cropToolbar.style.bottom = 'auto';
      this.cropToolbar.style.right = 'auto';
      this.cropToolbar.style.transform = 'none';
      this.cropToolbar.style.left = `${rect.left}px`;
      this.cropToolbar.style.top = `${rect.top}px`;
      this.cropToolbar.classList.add('is-dragging');
      this.positionMode = 'custom';

      try {
        this.cropToolbar.setPointerCapture(e.pointerId);
      } catch (_) {}

      e.preventDefault();
      e.stopPropagation();
    };

    const onToolbarPointerMove = (e) => {
      if (!this.isToolbarDragging) return;

      const dx = e.clientX - this.tbStartX;
      const dy = e.clientY - this.tbStartY;

      let newLeft = this.tbInitialLeft + dx;
      let newTop = this.tbInitialTop + dy;

      const tbW = this.cropToolbar.offsetWidth;
      const tbH = this.cropToolbar.offsetHeight;
      const winW = window.innerWidth;
      const winH = window.innerHeight;

      newLeft = Math.max(10, Math.min(winW - tbW - 10, newLeft));
      newTop = Math.max(38, Math.min(winH - tbH - 10, newTop));

      this.cropToolbar.style.left = `${newLeft}px`;
      this.cropToolbar.style.top = `${newTop}px`;
    };

    const onToolbarPointerUp = (e) => {
      if (this.isToolbarDragging) {
        this.isToolbarDragging = false;
        this.cropToolbar.classList.remove('is-dragging');
        try {
          this.cropToolbar.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }
    };

    this.cropToolbar.addEventListener('pointerdown', onToolbarPointerDown);
    this.cropToolbar.addEventListener('pointermove', onToolbarPointerMove);
    this.cropToolbar.addEventListener('pointerup', onToolbarPointerUp);
    this.cropToolbar.addEventListener('pointercancel', onToolbarPointerUp);

    // Pointer events for dragging crop box & handles
    this.container.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#crop-toolbar')) return; // Ignore toolbar clicks

      const handle = e.target.dataset.handle;
      const isBox = e.target === this.cropBox || e.target.classList.contains('crop-grid-line');

      if (!handle && !isBox) return;

      this.isDragging = true;
      this.container.classList.add('crop-dragging-active');
      this.dragTarget = handle || 'move';
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.cropStart = { ...this.workingState.crop };

      try {
        this.container.setPointerCapture(e.pointerId);
      } catch (_) {}

      e.preventDefault();
      e.stopPropagation();
    });

    this.container.addEventListener('pointermove', (e) => {
      if (!this.isDragging || !this.cropStart) return;

      const deltaX = e.clientX - this.dragStartX;
      const deltaY = e.clientY - this.dragStartY;

      this.handleDrag(deltaX, deltaY);
    });

    const endDrag = (e) => {
      if (this.isDragging) {
        this.isDragging = false;
        this.container.classList.remove('crop-dragging-active');
        this.dragTarget = null;
        this.cropStart = null;
        try {
          this.container.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }
    };

    this.container.addEventListener('pointerup', endDrag);
    this.container.addEventListener('pointercancel', endDrag);

    // Sync crop box position on viewport resize / scroll
    window.addEventListener('resize', () => {
      if (this.isOpen) {
        if (this.positionMode === 'bottom') {
          this.viewport.fitToSafeBox?.({ top: 52, bottom: 84, left: 28, right: 28 }, true);
        } else if (this.positionMode === 'top') {
          this.viewport.fitToSafeBox?.({ top: 96, bottom: 28, left: 28, right: 28 }, true);
        }
        this.updateCropBoxDom();
        if (this.positionMode === 'custom' && this.cropToolbar) {
          const rect = this.cropToolbar.getBoundingClientRect();
          const winW = window.innerWidth;
          const winH = window.innerHeight;
          const tbW = this.cropToolbar.offsetWidth;
          const tbH = this.cropToolbar.offsetHeight;
          const clampedX = Math.max(10, Math.min(winW - tbW - 10, rect.left));
          const clampedY = Math.max(38, Math.min(winH - tbH - 10, rect.top));
          this.cropToolbar.style.left = `${clampedX}px`;
          this.cropToolbar.style.top = `${clampedY}px`;
        }
      }
    });
  }

  /**
   * Set Toolbar position mode ('bottom', 'top') and fit image into safe area outside toolbar
   * @param {'bottom'|'top'} mode
   */
  setPositionMode(mode) {
    this.positionMode = mode;
    if (!this.cropToolbar) return;
    if (mode === 'top') {
      this.cropToolbar.style.top = 'calc(var(--titlebar-height) + 12px)';
      this.cropToolbar.style.bottom = 'auto';
      this.cropToolbar.style.left = '50%';
      this.cropToolbar.style.transform = 'translateX(-50%)';
      this.viewport.fitToSafeBox?.({ top: 96, bottom: 28, left: 28, right: 28 }, true);
    } else if (mode === 'bottom') {
      this.cropToolbar.style.top = 'auto';
      this.cropToolbar.style.bottom = '20px';
      this.cropToolbar.style.left = '50%';
      this.cropToolbar.style.transform = 'translateX(-50%)';
      this.viewport.fitToSafeBox?.({ top: 52, bottom: 84, left: 28, right: 28 }, true);
    }
    this.updateCropBoxDom();
  }

  /**
   * Open crop tool with current viewport state
   * @param {function} [onApply] 
   * @param {function} [onCancel] 
   */
  open(onApply = null, onCancel = null) {
    if (!this.viewport.image) return;

    this.isOpen = true;
    this.onApplyCallback = onApply;
    this.onCancelCallback = onCancel;

    // Snapshot state
    this.initialState = this.viewport.editState.clone();
    this.workingState = this.viewport.editState.clone();

    // Default crop box if none exists (80% centered)
    if (!this.workingState.crop) {
      this.workingState.setCrop({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
    }

    // Initialize straighten slider
    if (this.strSlider) {
      this.strSlider.value = this.workingState.straighten || 0;
      if (this.strVal) {
        const val = this.workingState.straighten || 0;
        this.strVal.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(1)}°`;
      }
    }

    document.body.classList.add('crop-mode-active');
    this.container.style.display = 'block';
    this.setPositionMode('bottom');
  }

  /**
   * Close crop tool UI
   */
  close() {
    this.isOpen = false;
    this.container.style.display = 'none';
    this.container.classList.remove('crop-dragging-active');
    document.body.classList.remove('crop-mode-active');
    this.isDragging = false;
    this.isToolbarDragging = false;
    this.viewport.fitToWindow?.(true);
  }

  /**
   * Commit crop and exit
   */
  apply() {
    if (typeof this.onApplyCallback === 'function') {
      this.onApplyCallback(this.workingState.clone());
    }
    this.close();
  }

  /**
   * Cancel crop and revert
   */
  cancel() {
    this.viewport.setEditState(this.initialState, true);
    if (typeof this.onCancelCallback === 'function') {
      this.onCancelCallback();
    }
    this.close();
  }

  /**
   * Set aspect ratio lock
   * @param {'free'|'1:1'|'4:3'|'3:2'|'16:9'} ar 
   */
  setAspectRatio(ar) {
    this.aspectRatio = ar;
    if (ar === 'free') return;

    const [arW, arH] = ar.split(':').map(Number);
    const targetRatio = arW / arH;

    const img = this.viewport.image;
    if (!img) return;

    const isRot = this.workingState.rotation === 90 || this.workingState.rotation === 270;
    const effW = isRot ? img.height : img.width;
    const effH = isRot ? img.width : img.height;

    const currentCrop = this.workingState.crop || { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };
    const centerX = currentCrop.x + currentCrop.width / 2;
    const centerY = currentCrop.y + currentCrop.height / 2;

    let newWidth = currentCrop.width;
    let newHeight = newWidth * (effW / effH) / targetRatio;

    if (newHeight > 0.95) {
      newHeight = 0.95;
      newWidth = newHeight * (effH / effW) * targetRatio;
    }
    if (newWidth > 0.95) {
      newWidth = 0.95;
      newHeight = newWidth * (effW / effH) / targetRatio;
    }

    const newX = Math.max(0, Math.min(1 - newWidth, centerX - newWidth / 2));
    const newY = Math.max(0, Math.min(1 - newHeight, centerY - newHeight / 2));

    this.workingState.setCrop({ x: newX, y: newY, width: newWidth, height: newHeight });
    this.updateCropBoxDom();
  }

  /**
   * Handle drag delta
   * @param {number} deltaX CSS px
   * @param {number} deltaY CSS px
   */
  handleDrag(deltaX, deltaY) {
    const img = this.viewport.image;
    if (!img) return;

    const isRot = this.workingState.rotation === 90 || this.workingState.rotation === 270;
    const effW = isRot ? img.height : img.width;
    const effH = isRot ? img.width : img.height;

    const scale = this.viewport.scale;
    const normDx = deltaX / (effW * scale);
    const normDy = deltaY / (effH * scale);

    const start = this.cropStart;
    let { x, y, width, height } = start;

    if (this.dragTarget === 'move') {
      x = Math.max(0, Math.min(1 - width, start.x + normDx));
      y = Math.max(0, Math.min(1 - height, start.y + normDy));
    } else {
      const minSize = 0.05;

      if (this.dragTarget.includes('w')) {
        const newX = Math.max(0, Math.min(start.x + start.width - minSize, start.x + normDx));
        width = start.x + start.width - newX;
        x = newX;
      }
      if (this.dragTarget.includes('e')) {
        width = Math.max(minSize, Math.min(1 - start.x, start.width + normDx));
      }
      if (this.dragTarget.includes('n')) {
        const newY = Math.max(0, Math.min(start.y + start.height - minSize, start.y + normDy));
        height = start.y + start.height - newY;
        y = newY;
      }
      if (this.dragTarget.includes('s')) {
        height = Math.max(minSize, Math.min(1 - start.y, start.height + normDy));
      }

      // Enforce aspect ratio lock during resize
      if (this.aspectRatio !== 'free') {
        const [arW, arH] = this.aspectRatio.split(':').map(Number);
        const targetRatio = arW / arH;
        height = width * (effW / effH) / targetRatio;
        if (y + height > 1) {
          height = 1 - y;
          width = height * (effH / effW) * targetRatio;
        }
      }
    }

    this.workingState.setCrop({ x, y, width, height });
    this.updateCropBoxDom();
  }

  /**
   * Map normalized crop box coordinates to viewport CSS coordinates
   */
  updateCropBoxDom() {
    if (!this.cropBox || !this.viewport.image) return;

    const img = this.viewport.image;
    const isRot = this.workingState.rotation === 90 || this.workingState.rotation === 270;
    const effW = isRot ? img.height : img.width;
    const effH = isRot ? img.width : img.height;

    const scale = this.viewport.scale;
    const offsetX = this.viewport.offsetX;
    const offsetY = this.viewport.offsetY;

    const crop = this.workingState.crop || { x: 0, y: 0, width: 1, height: 1 };

    const cssX = offsetX + crop.x * effW * scale;
    const cssY = offsetY + crop.y * effH * scale;
    const cssW = crop.width * effW * scale;
    const cssH = crop.height * effH * scale;

    this.cropBox.style.left = `${Math.round(cssX)}px`;
    this.cropBox.style.top = `${Math.round(cssY)}px`;
    this.cropBox.style.width = `${Math.round(cssW)}px`;
    this.cropBox.style.height = `${Math.round(cssH)}px`;
  }
}
