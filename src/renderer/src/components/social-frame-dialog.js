/**
 * Vuno Vision — Social Media Frame & Blur Fill (4:5 / 9:16 / 1:1 / 16:9)
 * Fits any photo cleanly into social ratios without cropping using blurred photo fill or studio borders.
 */

import { t, watchLanguage } from '../core/i18n.js';

const RATIOS = {
  '4:5': [1080, 1350],
  '9:16': [1080, 1920],
  '1:1': [1080, 1080],
  '16:9': [1920, 1080],
};

export class SocialFrameDialog {
  constructor(api, onSavePng, onToast) {
    this.api = api;
    this.onSavePng = onSavePng;
    this.onToast = onToast;
    this.el = null;
    this.image = null;
    this.ratio = '4:5';
    this.bgMode = 'blur';
  }

  _ensureDom() {
    if (this.el) return;
    const wrap = document.createElement('div');
    wrap.className = 'ai-preview-overlay';
    wrap.style.display = 'none';
    wrap.innerHTML = `
      <div class="ai-preview-card" style="width: min(860px, 94vw);">
        <div class="ai-preview-header">
          <div>
            <div class="ai-preview-title" data-i18n="sf.title">Sosyal Medya Çerçeve & Bulanık Dolgu</div>
            <div class="ai-preview-sub" data-i18n="sf.sub">Fotoğrafı kırpmadan Instagram, Story veya kare oranına oturtun</div>
          </div>
          <button type="button" class="ai-preview-close" id="sf-close">✕</button>
        </div>

        <div class="wm-controls">
          <div class="col-layout-group">
            <button type="button" class="win-btn win-btn-secondary active" data-sf-ratio="4:5">4:5 Post</button>
            <button type="button" class="win-btn win-btn-secondary" data-sf-ratio="9:16">9:16 Story</button>
            <button type="button" class="win-btn win-btn-secondary" data-sf-ratio="1:1">1:1</button>
            <button type="button" class="win-btn win-btn-secondary" data-sf-ratio="16:9">16:9</button>
          </div>
          <select class="wm-select" id="sf-bg">
            <option value="blur" data-i18n="sf.bgBlur">Bulanık Fotoğraf</option>
            <option value="dark" data-i18n="sf.bgDark">Koyu Stüdyo</option>
            <option value="white" data-i18n="sf.bgWhite">Beyaz Çerçeve</option>
          </select>
          <label class="wm-range-lbl"><span data-i18n="sf.pad">Kenar Boşluğu</span> <input type="range" id="sf-pad" min="0" max="16" value="5" /></label>
        </div>

        <div class="col-preview-wrap">
          <canvas id="sf-canvas"></canvas>
        </div>

        <div class="ai-preview-footer">
          <button type="button" class="win-btn win-btn-secondary" id="sf-cancel" data-i18n="aip.close">Kapat</button>
          <div class="ai-preview-actions">
            <button type="button" class="win-btn win-btn-secondary" id="sf-copy" data-i18n="aip.copy">Panoya Kopyala</button>
            <button type="button" class="win-btn win-btn-primary" id="sf-save" data-i18n="aip.save">Farklı Kaydet</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    this.canvas = wrap.querySelector('#sf-canvas');
    this.bgEl = wrap.querySelector('#sf-bg');
    this.padEl = wrap.querySelector('#sf-pad');

    wrap.querySelector('#sf-close').addEventListener('click', () => this.close());
    wrap.querySelector('#sf-cancel').addEventListener('click', () => this.close());
    this.bgEl.addEventListener('change', () => { this.bgMode = this.bgEl.value; this._render(); });
    this.padEl.addEventListener('input', () => this._render());

    wrap.querySelectorAll('[data-sf-ratio]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wrap.querySelectorAll('[data-sf-ratio]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.ratio = btn.dataset.sfRatio;
        this._render();
      });
    });

    wrap.querySelector('#sf-copy').addEventListener('click', async () => {
      const dataUrl = this._renderFullDataUrl();
      if (dataUrl && this.api?.writeClipboardImage) {
        await this.api.writeClipboardImage(dataUrl);
        this.onToast?.(t('sf.copied'));
      }
    });

    wrap.querySelector('#sf-save').addEventListener('click', async () => {
      const dataUrl = this._renderFullDataUrl();
      if (dataUrl && this.onSavePng) {
        const tag = this.ratio.replace(':', 'x');
        await this.onSavePng(dataUrl, `_${tag}.png`, t('aip.save'));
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

  _drawToCanvas(canvas, outW, outH) {
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    const bmp = this.image.bitmap;
    const iw = this.image.width;
    const ih = this.image.height;

    if (this.bgMode === 'blur') {
      ctx.save();
      ctx.filter = `blur(${Math.round(Math.max(outW, outH) * 0.025)}px) brightness(0.72)`;
      const coverScale = Math.max(outW / iw, outH / ih) * 1.12;
      const cw = iw * coverScale;
      const ch = ih * coverScale;
      ctx.drawImage(bmp, (outW - cw) / 2, (outH - ch) / 2, cw, ch);
      ctx.restore();
    } else if (this.bgMode === 'white') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, outW, outH);
    } else {
      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, outW, outH);
    }

    const padFrac = Number(this.padEl.value) / 100;
    const availW = outW * (1 - padFrac * 2);
    const availH = outH * (1 - padFrac * 2);
    const fitScale = Math.min(availW / iw, availH / ih);
    const dw = Math.round(iw * fitScale);
    const dh = Math.round(ih * fitScale);
    const dx = Math.round((outW - dw) / 2);
    const dy = Math.round((outH - dh) / 2);

    ctx.save();
    if (padFrac > 0) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = Math.round(Math.max(outW, outH) * 0.022);
      ctx.shadowOffsetY = Math.round(Math.max(outW, outH) * 0.008);
    }
    ctx.drawImage(bmp, dx, dy, dw, dh);
    ctx.restore();
  }

  _render() {
    if (!this.image?.bitmap) return;
    const [rw, rh] = RATIOS[this.ratio] || RATIOS['4:5'];
    const scale = 600 / Math.max(rw, rh);
    this._drawToCanvas(this.canvas, Math.round(rw * scale), Math.round(rh * scale));
  }

  _renderFullDataUrl() {
    if (!this.image?.bitmap) return null;
    const [rw, rh] = RATIOS[this.ratio] || RATIOS['4:5'];
    const full = document.createElement('canvas');
    this._drawToCanvas(full, rw, rh);
    return full.toDataURL('image/png');
  }

  close() {
    if (this.el) this.el.style.display = 'none';
  }
}
