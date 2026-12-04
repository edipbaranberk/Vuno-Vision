/**
 * Vuno Vision — AI Progress & Before/After Preview Modal
 * Shows live progress during heavy AI / 2x Upscale operations and lets
 * the user inspect the output before copying or saving.
 */

import { t, watchLanguage } from '../core/i18n.js';

export class AiPreviewDialog {
  constructor() {
    this.el = null;
    this._urls = [];
    this._onCopy = null;
    this._onSave = null;
  }

  _ensureDom() {
    if (this.el) return;
    const wrap = document.createElement('div');
    wrap.className = 'ai-preview-overlay';
    wrap.style.display = 'none';
    wrap.innerHTML = `
      <div class="ai-preview-card">
        <div class="ai-preview-header">
          <div>
            <div class="ai-preview-title" id="aip-title">İşleniyor...</div>
            <div class="ai-preview-sub" id="aip-sub"></div>
          </div>
          <button type="button" class="ai-preview-close" id="aip-close" title="Kapat">✕</button>
        </div>

        <div class="ai-preview-loading" id="aip-loading">
          <div class="ai-preview-spinner"></div>
          <div class="ai-preview-progress-row">
            <div class="ai-preview-track">
              <div class="ai-preview-bar" id="aip-bar" style="width: 0%;"></div>
            </div>
            <span class="ai-preview-pct" id="aip-pct">0%</span>
          </div>
          <div class="ai-preview-detail" id="aip-detail">Model hazırlanıyor...</div>
        </div>

        <div class="ai-preview-compare" id="aip-compare" style="display: none;">
          <div class="ai-preview-pane">
            <div class="ai-preview-badge" data-i18n="aip.before">Önce</div>
            <div class="ai-preview-img-box">
              <img id="aip-before" alt="Before" />
            </div>
          </div>
          <div class="ai-preview-pane">
            <div class="ai-preview-badge ai-preview-badge-after" data-i18n="aip.after">Sonra</div>
            <div class="ai-preview-img-box" id="aip-after-box">
              <img id="aip-after" alt="After" />
            </div>
          </div>
        </div>

        <div class="ai-preview-picker" id="aip-picker" style="display: none;">
          <div class="ai-preview-picker-stage" id="aip-picker-stage">
            <img id="aip-picker-img" alt="Select" draggable="false" />
            <div class="ai-preview-picker-box" id="aip-picker-box" style="display: none;"></div>
          </div>
        </div>

        <div class="ai-preview-footer" id="aip-footer" style="display: none;">
          <div class="ai-preview-actions">
            <button type="button" class="win-btn win-btn-secondary" id="aip-btn-cancel" data-i18n="aip.close">Kapat</button>
            <button type="button" class="win-btn win-btn-secondary" id="aip-btn-zoom" data-i18n="aip.zoomIn">🔍 Detay Yakınlaştır</button>
          </div>
          <div class="ai-preview-actions">
            <button type="button" class="win-btn win-btn-secondary" id="aip-btn-copy" data-i18n="aip.copy">Panoya Kopyala</button>
            <button type="button" class="win-btn win-btn-primary" id="aip-btn-save" data-i18n="aip.save">Farklı Kaydet</button>
            <button type="button" class="win-btn win-btn-primary" id="aip-btn-run-region" data-i18n="aip.runRegion" style="display: none;">Seçili Yüzü Onar</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    watchLanguage(wrap);

    this.titleEl = wrap.querySelector('#aip-title');
    this.subEl = wrap.querySelector('#aip-sub');
    this.loadingEl = wrap.querySelector('#aip-loading');
    this.barEl = wrap.querySelector('#aip-bar');
    this.pctEl = wrap.querySelector('#aip-pct');
    this.detailEl = wrap.querySelector('#aip-detail');
    this.compareEl = wrap.querySelector('#aip-compare');
    this.beforeImg = wrap.querySelector('#aip-before');
    this.afterImg = wrap.querySelector('#aip-after');
    this.afterBox = wrap.querySelector('#aip-after-box');
    this.footerEl = wrap.querySelector('#aip-footer');
    this.btnCopy = wrap.querySelector('#aip-btn-copy');
    this.btnSave = wrap.querySelector('#aip-btn-save');
    this.btnZoom = wrap.querySelector('#aip-btn-zoom');
    this.pickerEl = wrap.querySelector('#aip-picker');
    this.pickerStage = wrap.querySelector('#aip-picker-stage');
    this.pickerImg = wrap.querySelector('#aip-picker-img');
    this.pickerBox = wrap.querySelector('#aip-picker-box');
    this.btnRunRegion = wrap.querySelector('#aip-btn-run-region');
    this.isZoomed = false;
    this._selectedRegion = null;
    this._onConfirmRegion = null;

    wrap.querySelector('#aip-close').addEventListener('click', () => this.close());
    wrap.querySelector('#aip-btn-cancel').addEventListener('click', () => this.close());
    this.btnZoom.addEventListener('click', () => {
      this.isZoomed = !this.isZoomed;
      this.compareEl.classList.toggle('zoomed', this.isZoomed);
      this.btnZoom.textContent = this.isZoomed ? t('aip.zoomOut') : t('aip.zoomIn');
    });
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap && this.footerEl.style.display !== 'none') this.close();
    });
    this.btnCopy.addEventListener('click', async () => {
      if (this._onCopy) await this._onCopy();
    });
    this.btnSave.addEventListener('click', async () => {
      if (this._onSave) await this._onSave();
    });
    this.btnRunRegion.addEventListener('click', async () => {
      if (this._onConfirmRegion) await this._onConfirmRegion(this._selectedRegion);
    });

    let dragStart = null;
    this.pickerStage.addEventListener('mousedown', (e) => {
      const rect = this.pickerImg.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
      dragStart = { x: e.clientX - rect.left, y: e.clientY - rect.top, rect };
      this.pickerBox.style.display = 'block';
      this.pickerBox.style.left = `${dragStart.x}px`;
      this.pickerBox.style.top = `${dragStart.y}px`;
      this.pickerBox.style.width = '0px';
      this.pickerBox.style.height = '0px';
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragStart) return;
      const { rect } = dragStart;
      const curX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const curY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      const x = Math.min(dragStart.x, curX);
      const y = Math.min(dragStart.y, curY);
      const w = Math.abs(curX - dragStart.x);
      const h = Math.abs(curY - dragStart.y);
      this.pickerBox.style.left = `${x}px`;
      this.pickerBox.style.top = `${y}px`;
      this.pickerBox.style.width = `${w}px`;
      this.pickerBox.style.height = `${h}px`;
      const scaleX = this.pickerImg.naturalWidth / rect.width;
      const scaleY = this.pickerImg.naturalHeight / rect.height;
      this._selectedRegion = (w > 10 && h > 10)
        ? { x: x * scaleX, y: y * scaleY, width: w * scaleX, height: h * scaleY }
        : null;
    });
    window.addEventListener('mouseup', () => { dragStart = null; });
  }

  _clearUrls() {
    for (const u of this._urls) {
      try { URL.revokeObjectURL(u); } catch {}
    }
    this._urls = [];
  }

  showLoading({ title, subtitle = '', detail = 'Hazırlanıyor...' }) {
    this._ensureDom();
    this._clearUrls();
    this.titleEl.textContent = title;
    this.subEl.textContent = subtitle;
    this.detailEl.textContent = detail;
    this.barEl.style.width = '0%';
    this.pctEl.textContent = '0%';
    this.loadingEl.style.display = 'flex';
    this.compareEl.style.display = 'none';
    if (this.pickerEl) this.pickerEl.style.display = 'none';
    this.footerEl.style.display = 'none';
    this.el.style.display = 'flex';
  }

  showRegionPicker({ title, subtitle = '', imageSrc, onConfirm }) {
    this._ensureDom();
    this._selectedRegion = null;
    this._onConfirmRegion = onConfirm;
    this.titleEl.textContent = title;
    this.subEl.textContent = subtitle;
    this.pickerImg.src = imageSrc;
    this.pickerBox.style.display = 'none';
    this.loadingEl.style.display = 'none';
    this.compareEl.style.display = 'none';
    this.pickerEl.style.display = 'flex';
    this.btnZoom.style.display = 'none';
    this.btnCopy.style.display = 'none';
    this.btnSave.style.display = 'none';
    this.btnRunRegion.style.display = '';
    this.footerEl.style.display = 'flex';
    this.el.style.display = 'flex';
  }

  setProgress(percent, detail) {
    if (!this.el) return;
    const p = Math.max(0, Math.min(100, Math.round(percent || 0)));
    this.barEl.style.width = `${p}%`;
    this.pctEl.textContent = `${p}%`;
    if (detail) this.detailEl.textContent = detail;
  }

  showResult({ title, subtitle = '', beforeSrc, afterSrc, checkerboard = false, onCopy, onSave }) {
    this._ensureDom();
    if (beforeSrc?.startsWith?.('blob:')) this._urls.push(beforeSrc);
    if (afterSrc?.startsWith?.('blob:')) this._urls.push(afterSrc);
    this.titleEl.textContent = title;
    this.subEl.textContent = subtitle;
    this.beforeImg.src = beforeSrc;
    this.afterImg.src = afterSrc;
    this.afterBox.classList.toggle('checkerboard', Boolean(checkerboard));
    this.isZoomed = false;
    this.compareEl.classList.remove('zoomed');
    if (this.btnZoom) this.btnZoom.textContent = t('aip.zoomIn');
    this._onCopy = onCopy || null;
    this._onSave = onSave || null;
    this.btnCopy.style.display = onCopy ? '' : 'none';
    this.btnSave.style.display = onSave ? '' : 'none';
    if (this.btnZoom) this.btnZoom.style.display = '';
    if (this.btnRunRegion) this.btnRunRegion.style.display = 'none';
    if (this.pickerEl) this.pickerEl.style.display = 'none';
    this.loadingEl.style.display = 'none';
    this.compareEl.style.display = 'grid';
    this.footerEl.style.display = 'flex';
    this.el.style.display = 'flex';
  }

  close() {
    if (!this.el) return;
    this.el.style.display = 'none';
    this._clearUrls();
  }
}
