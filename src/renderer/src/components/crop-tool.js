/**
 * Vuno Vision - Non-Destructive Interactive Crop & Straighten Tool
 * Step 8: Multi-handle draggable crop box with rule-of-thirds grid, aspect ratio locks, and live straighten preview.
 */

import { EditState } from '../core/edit-state.js';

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

    // Callbacks
    this.onApplyCallback = null;
    this.onCancelCallback = null;

    this.renderDom();
    this.bindEvents();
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
        <div class="crop-aspect-group">
          <button class="crop-aspect-btn active" data-ar="free">Serbest</button>
          <button class="crop-aspect-btn" data-ar="1:1">1:1</button>
          <button class="crop-aspect-btn" data-ar="4:3">4:3</button>
          <button class="crop-aspect-btn" data-ar="3:2">3:2</button>
          <button class="crop-aspect-btn" data-ar="16:9">16:9</button>
        </div>

        <div class="crop-toolbar-divider"></div>

        <div class="crop-straighten-group">
          <span class="crop-str-label">Açı:</span>
          <input type="range" class="crop-str-slider" id="crop-str-slider" min="-10" max="10" step="0.5" value="0">
          <span class="crop-str-val" id="crop-str-val">0.0°</span>
          <button class="crop-str-reset" id="crop-str-reset" title="Açıyı Sıfırla">⟲</button>
        </div>

        <div class="crop-toolbar-divider"></div>

        <div class="crop-actions">
          <button class="crop-action-btn crop-btn-cancel" id="crop-btn-cancel" title="İptal (ESC)">✕ İptal</button>
          <button class="crop-action-btn crop-btn-apply" id="crop-btn-apply" title="Uygula (Enter)">✓ Uygula</button>
        </div>
      </div>
    `;

    this.cropBox = this.container.querySelector('#crop-box');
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

    // Pointer events for dragging crop box & handles
    this.container.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#crop-toolbar')) return; // Ignore toolbar clicks

      const handle = e.target.dataset.handle;
      const isBox = e.target === this.cropBox || e.target.classList.contains('crop-grid-line');

      if (!handle && !isBox) return;

      this.isDragging = true;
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
        this.updateCropBoxDom();
      }
    });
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

    this.container.style.display = 'block';
    this.updateCropBoxDom();
  }

  /**
   * Close crop tool UI
   */
  close() {
    this.isOpen = false;
    this.container.style.display = 'none';
    this.isDragging = false;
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
