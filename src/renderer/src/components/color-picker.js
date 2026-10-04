/**
 * Vuno Vision - Color Picker UI Component
 * Step 7: Minimalist Eyedropper Card with High-DPI & Inverse Viewport Coordinate Support
 */

export class ColorPicker {
  /**
   * @param {HTMLElement} cardContainer 
   * @param {import('../core/viewport.js').CanvasViewport} viewport 
   */
  constructor(cardContainer, viewport) {
    this.container = cardContainer;
    this.viewport = viewport;
    this.isActive = false;
    this.currentResult = null;
    this.copyTimeout = null;

    this.renderInitialDom();
    this.bindEvents();
  }

  renderInitialDom() {
    this.container.className = 'color-picker-card';
    this.container.style.display = 'none';
    this.container.innerHTML = `
      <div class="color-picker-header">
        <div class="color-preview-circle" id="picker-swatch"></div>
        <div class="color-titles">
          <span class="color-hex" id="picker-hex">#000000</span>
          <span class="color-coord" id="picker-coords">X: 0, Y: 0 px</span>
        </div>
        <button class="color-close-btn" id="picker-close-btn" title="Kapat (P / ESC)">✕</button>
      </div>

      <div class="color-values">
        <div class="color-row">
          <span class="val-label">RGB</span>
          <span class="val-text" id="picker-rgb">255, 255, 255</span>
        </div>
        <div class="color-row">
          <span class="val-label">HSL</span>
          <span class="val-text" id="picker-hsl">0°, 0%, 100%</span>
        </div>
      </div>

      <div class="color-actions">
        <button class="btn-copy-color" id="btn-copy-color">
          <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          <span id="btn-copy-text">Kopyala</span>
        </button>
      </div>
    `;

    this.swatchEl = this.container.querySelector('#picker-swatch');
    this.hexEl = this.container.querySelector('#picker-hex');
    this.rgbEl = this.container.querySelector('#picker-rgb');
    this.hslEl = this.container.querySelector('#picker-hsl');
    this.coordsEl = this.container.querySelector('#picker-coords');
    this.closeBtn = this.container.querySelector('#picker-close-btn');
    this.copyBtn = this.container.querySelector('#btn-copy-color');
    this.copyText = this.container.querySelector('#btn-copy-text');
  }

  bindEvents() {
    this.closeBtn?.addEventListener('click', () => {
      this.disable();
    });

    this.copyBtn?.addEventListener('click', async () => {
      if (!this.currentResult) return;
      try {
        await navigator.clipboard.writeText(this.currentResult.hex);
        if (this.copyText) {
          this.copyText.textContent = '✓ Kopyalandı!';
          clearTimeout(this.copyTimeout);
          this.copyTimeout = setTimeout(() => {
            if (this.copyText) this.copyText.textContent = 'Kopyala';
          }, 1500);
        }
      } catch (err) {
        console.error('Clipboard copy failed:', err);
      }
    });

    // Connect with viewport click
    this.viewport.onColorPick((result, mouseEvent) => {
      this.showResult(result, mouseEvent.clientX, mouseEvent.clientY);
    });
  }

  /**
   * Display color pick result
   * @param {object} result 
   * @param {number} clientX 
   * @param {number} clientY 
   */
  showResult(result, clientX = null, clientY = null) {
    if (!result) return;
    this.currentResult = result;

    if (this.swatchEl) {
      this.swatchEl.style.backgroundColor = result.hex;
      this.swatchEl.style.boxShadow = `0 0 16px ${result.hex}88`;
    }
    if (this.hexEl) this.hexEl.textContent = result.hex;
    if (this.rgbEl) this.rgbEl.textContent = `${result.r}, ${result.g}, ${result.b}`;
    if (this.hslEl) this.hslEl.textContent = result.hsl;
    if (this.coordsEl) this.coordsEl.textContent = `X: ${result.imageX}, Y: ${result.imageY} px`;

    // Position floating card near click position or anchored on screen
    this.container.style.display = 'flex';
    requestAnimationFrame(() => {
      this.container.classList.add('visible');
    });

    if (clientX != null && clientY != null) {
      const cardW = 200;
      const cardH = 150;
      const pad = 20;

      let left = clientX + 16;
      let top = clientY + 16;

      if (left + cardW > window.innerWidth - pad) {
        left = clientX - cardW - 16;
      }
      if (top + cardH > window.innerHeight - pad - 60) {
        top = clientY - cardH - 16;
      }

      left = Math.max(pad, left);
      top = Math.max(pad + 40, top);

      this.container.style.left = `${left}px`;
      this.container.style.top = `${top}px`;
    }
  }

  enable() {
    this.isActive = true;
    this.viewport.setColorPickerMode(true);
    // Visual indicator on HUD can also be triggered
  }

  disable() {
    this.isActive = false;
    this.viewport.setColorPickerMode(false);
    this.container.classList.remove('visible');
    setTimeout(() => {
      if (!this.isActive) {
        this.container.style.display = 'none';
      }
    }, 200);
  }

  toggle() {
    if (this.isActive) {
      this.disable();
    } else {
      this.enable();
    }
  }
}
