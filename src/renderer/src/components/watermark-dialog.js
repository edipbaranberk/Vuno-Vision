/**
 * Vuno Vision — Quick Watermark / Signature Studio
 * Live preview text watermark (corner, center, or diagonal tile) with Copy & Save PNG.
 */

import { t, watchLanguage } from '../core/i18n.js';

export class WatermarkDialog {
  constructor(api, onSavePng, onToast) {
    this.api = api;
    this.onSavePng = onSavePng;
    this.onToast = onToast;
    this.el = null;
    this.image = null;
    this.pos = 'br';
    this.color = '#ffffff';
  }

  _ensureDom() {
    if (this.el) return;
    const wrap = document.createElement('div');
    wrap.className = 'ai-preview-overlay';
    wrap.style.display = 'none';
    wrap.innerHTML = `
      <div class="ai-preview-card" style="width: min(880px, 94vw);">
        <div class="ai-preview-header">
          <div>
            <div class="ai-preview-title" data-i18n="wm.title">Filigran / İmza Stüdyosu</div>
            <div class="ai-preview-sub" data-i18n="wm.sub">Metin, konum, boyut ve saydamlığı canlı önizleme ile ayarlayın</div>
          </div>
          <button type="button" class="ai-preview-close" id="wm-close">✕</button>
        </div>

        <div class="wm-controls">
          <input type="text" class="srch-input" id="wm-text" value="© Vuno Vision" style="min-width: 180px; flex: 1;" />
          <select class="wm-select" id="wm-pos">
            <option value="br" data-i18n="wm.posBR">Sağ Alt</option>
            <option value="bl" data-i18n="wm.posBL">Sol Alt</option>
            <option value="center" data-i18n="wm.posCenter">Orta</option>
            <option value="tile" data-i18n="wm.posTile">Çapraz Döşeme</option>
          </select>
          <label class="wm-range-lbl"><span data-i18n="wm.opacity">Saydamlık</span> <input type="range" id="wm-opacity" min="10" max="100" value="55" /></label>
          <label class="wm-range-lbl"><span data-i18n="wm.size">Boyut</span> <input type="range" id="wm-size" min="16" max="96" value="38" /></label>
          <div class="wm-colors">
            <button type="button" class="ann-color active" data-wm-color="#ffffff" style="background:#ffffff"></button>
            <button type="button" class="ann-color" data-wm-color="#000000" style="background:#000000;border:1px solid #64748b"></button>
            <button type="button" class="ann-color" data-wm-color="#f59e0b" style="background:#f59e0b"></button>
          </div>
        </div>

        <div class="col-preview-wrap">
          <canvas id="wm-canvas"></canvas>
        </div>

        <div class="ai-preview-footer">
          <button type="button" class="win-btn win-btn-secondary" id="wm-cancel" data-i18n="aip.close">Kapat</button>
          <div class="ai-preview-actions">
            <button type="button" class="win-btn win-btn-secondary" id="wm-copy" data-i18n="aip.copy">Panoya Kopyala</button>
            <button type="button" class="win-btn win-btn-primary" id="wm-save" data-i18n="aip.save">Farklı Kaydet</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    this.canvas = wrap.querySelector('#wm-canvas');
    this.textEl = wrap.querySelector('#wm-text');
    this.posEl = wrap.querySelector('#wm-pos');
    this.opacityEl = wrap.querySelector('#wm-opacity');
    this.sizeEl = wrap.querySelector('#wm-size');

    wrap.querySelector('#wm-close').addEventListener('click', () => this.close());
    wrap.querySelector('#wm-cancel').addEventListener('click', () => this.close());
    this.textEl.addEventListener('input', () => this._render());
    this.posEl.addEventListener('change', () => { this.pos = this.posEl.value; this._render(); });
    this.opacityEl.addEventListener('input', () => this._render());
    this.sizeEl.addEventListener('input', () => this._render());

    wrap.querySelectorAll('[data-wm-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wrap.querySelectorAll('[data-wm-color]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.color = btn.dataset.wmColor;
        this._render();
      });
    });

    wrap.querySelector('#wm-copy').addEventListener('click', async () => {
      const dataUrl = this._renderFullDataUrl();
      if (dataUrl && this.api?.writeClipboardImage) {
        await this.api.writeClipboardImage(dataUrl);
        this.onToast?.(t('wm.copied'));
      }
    });

    wrap.querySelector('#wm-save').addEventListener('click', async () => {
      const dataUrl = this._renderFullDataUrl();
      if (dataUrl && this.onSavePng) {
        await this.onSavePng(dataUrl, '_watermark.png', t('aip.save'));
        this.close();
      }
    });

    watchLanguage(wrap);
  }

  open(imageData) {
    this._ensureDom();
    this.image = imageData;
    this.el.style.display = 'flex';
    this._render();
  }

  _drawToCanvas(canvas, w, h) {
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(this.image.bitmap, 0, 0, w, h);

    const text = (this.textEl.value || '').trim();
    if (!text) return;

    const scaleRatio = Math.max(w, h) / 1200;
    const fontSize = Math.max(12, Math.round(Number(this.sizeEl.value) * scaleRatio));
    const alpha = Math.max(0.1, Math.min(1, Number(this.opacityEl.value) / 100));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.shadowColor = this.color === '#000000' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = Math.max(4, fontSize * 0.16);

    const margin = Math.round(fontSize * 0.9);
    if (this.pos === 'br') {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(text, w - margin, h - margin);
    } else if (this.pos === 'bl') {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(text, margin, h - margin);
    } else if (this.pos === 'center') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2);
    } else {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const stepX = Math.max(ctx.measureText(text).width + fontSize * 2.5, 180 * scaleRatio);
      const stepY = Math.max(fontSize * 3.8, 120 * scaleRatio);
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 6);
      const diag = Math.hypot(w, h);
      for (let y = -diag / 2; y <= diag / 2; y += stepY) {
        for (let x = -diag / 2; x <= diag / 2; x += stepX) {
          ctx.fillText(text, x, y);
        }
      }
    }
    ctx.restore();
  }

  _render() {
    if (!this.image?.bitmap) return;
    const maxPreview = 1000;
    const scale = Math.min(1, maxPreview / Math.max(this.image.width, this.image.height));
    const pw = Math.max(1, Math.round(this.image.width * scale));
    const ph = Math.max(1, Math.round(this.image.height * scale));
    this._drawToCanvas(this.canvas, pw, ph);
  }

  _renderFullDataUrl() {
    if (!this.image?.bitmap) return null;
    const full = document.createElement('canvas');
    this._drawToCanvas(full, this.image.width, this.image.height);
    return full.toDataURL('image/png');
  }

  close() {
    if (this.el) this.el.style.display = 'none';
  }
}
