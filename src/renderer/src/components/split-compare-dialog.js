/**
 * Vuno Vision — Split Curtain Before/After Photo Comparison
 * Draggable vertical divider to compare two photos pixel-by-pixel.
 */

import { t, watchLanguage } from '../core/i18n.js';

export class SplitCompareDialog {
  constructor(api, loader) {
    this.api = api;
    this.loader = loader;
    this.el = null;
    this.splitPct = 50;
  }

  _ensureDom() {
    if (this.el) return;
    const wrap = document.createElement('div');
    wrap.className = 'ai-preview-overlay';
    wrap.style.display = 'none';
    wrap.innerHTML = `
      <div class="ai-preview-card" style="width: min(960px, 94vw);">
        <div class="ai-preview-header">
          <div>
            <div class="ai-preview-title" data-i18n="cmp.title">Perdeli Karşılaştırma (Split View)</div>
            <div class="ai-preview-sub" data-i18n="cmp.sub">İki fotoğrafı karşılaştırmak için ortadaki çizgiyi sağa-sola sürükleyin</div>
          </div>
          <button type="button" class="ai-preview-close" id="cmp-close">✕</button>
        </div>

        <div class="cmp-stage-wrap">
          <div class="cmp-stage" id="cmp-stage">
            <img id="cmp-img-right" class="cmp-img" alt="Right" draggable="false" />
            <div class="cmp-left-clip" id="cmp-left-clip">
              <img id="cmp-img-left" class="cmp-img" alt="Left" draggable="false" />
            </div>
            <div class="cmp-divider" id="cmp-divider">
              <div class="cmp-handle">⇆</div>
            </div>
            <div class="cmp-tag cmp-tag-left" id="cmp-lbl-left"></div>
            <div class="cmp-tag cmp-tag-right" id="cmp-lbl-right"></div>
          </div>
        </div>

        <div class="ai-preview-footer">
          <button type="button" class="win-btn win-btn-secondary" id="cmp-pick-second" data-i18n="cmp.pickSecond">2. Fotoğrafı Değiştir</button>
          <button type="button" class="win-btn win-btn-primary" id="cmp-done" data-i18n="aip.close">Kapat</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    this.stage = wrap.querySelector('#cmp-stage');
    this.imgLeft = wrap.querySelector('#cmp-img-left');
    this.imgRight = wrap.querySelector('#cmp-img-right');
    this.leftClip = wrap.querySelector('#cmp-left-clip');
    this.divider = wrap.querySelector('#cmp-divider');
    this.lblLeft = wrap.querySelector('#cmp-lbl-left');
    this.lblRight = wrap.querySelector('#cmp-lbl-right');

    wrap.querySelector('#cmp-close').addEventListener('click', () => this.close());
    wrap.querySelector('#cmp-done').addEventListener('click', () => this.close());
    wrap.querySelector('#cmp-pick-second').addEventListener('click', () => this._pickSecond());

    let dragging = false;
    const updateSplit = (clientX) => {
      const rect = this.stage.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
      this._setSplit(pct);
    };

    this.stage.addEventListener('pointerdown', (e) => {
      dragging = true;
      updateSplit(e.clientX);
    });
    window.addEventListener('pointermove', (e) => {
      if (dragging) updateSplit(e.clientX);
    });
    window.addEventListener('pointerup', () => {
      dragging = false;
    });

    watchLanguage(wrap);
  }

  _setSplit(pct) {
    this.splitPct = pct;
    this.leftClip.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    this.divider.style.left = `${pct}%`;
  }

  _bitmapToUrl(bitmap, w, h) {
    const c = document.createElement('canvas');
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.92);
  }

  async open(leftImage, rightPath = null) {
    this._ensureDom();
    this.imgLeft.src = this._bitmapToUrl(leftImage.bitmap, leftImage.width, leftImage.height);
    const leftName = (leftImage.path || '').split(/[\\/]/).pop() || t('cmp.left');
    this.lblLeft.textContent = `${t('cmp.left')}: ${leftName}`;

    this._setSplit(50);
    this.el.style.display = 'flex';

    if (rightPath) {
      await this._loadRight(rightPath);
    } else {
      this.imgRight.src = this.imgLeft.src;
      this.lblRight.textContent = `${t('cmp.right')}: ${leftName}`;
    }
  }

  async _loadRight(filePath) {
    try {
      const data = await this.loader.load(filePath);
      if (data?.bitmap) {
        this.imgRight.src = this._bitmapToUrl(data.bitmap, data.width, data.height);
        const rightName = filePath.split(/[\\/]/).pop() || t('cmp.right');
        this.lblRight.textContent = `${t('cmp.right')}: ${rightName}`;
      }
    } catch {}
  }

  async _pickSecond() {
    if (!this.api?.selectBatchFiles) return;
    const files = await this.api.selectBatchFiles();
    if (Array.isArray(files) && files.length > 0) {
      await this._loadRight(files[0]);
    }
  }

  close() {
    if (this.el) this.el.style.display = 'none';
  }
}
