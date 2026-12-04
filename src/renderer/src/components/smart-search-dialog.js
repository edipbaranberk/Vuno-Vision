/**
 * Vuno Vision — Smart Folder Search (Filename + Windows Native OCR Text)
 * Lets users search across all images in the active folder by text inside photos.
 */

import { t, watchLanguage } from '../core/i18n.js';

export class SmartSearchDialog {
  constructor(api, onSelectFile) {
    this.api = api;
    this.onSelectFile = onSelectFile;
    this.el = null;
    this.ocrIndex = new Map(); // path -> lowercase text
    this.files = [];
    this.isScanning = false;
  }

  _ensureDom() {
    if (this.el) return;
    const wrap = document.createElement('div');
    wrap.className = 'ai-preview-overlay';
    wrap.style.display = 'none';
    wrap.innerHTML = `
      <div class="ai-preview-card" style="width: min(680px, 92vw);">
        <div class="ai-preview-header">
          <div>
            <div class="ai-preview-title" data-i18n="srch.title">Klasörde Akıllı Arama (Dosya & OCR Metin)</div>
            <div class="ai-preview-sub" id="srch-sub" data-i18n="srch.sub">Fotoğrafların içindeki yazılara veya dosya adına göre arayın</div>
          </div>
          <button type="button" class="ai-preview-close" id="srch-close">✕</button>
        </div>

        <div class="srch-bar">
          <input type="text" class="srch-input" id="srch-input" data-i18n-placeholder="srch.placeholder" placeholder="Örn: fatura, IBAN, plaka, 2025..." />
          <button type="button" class="win-btn win-btn-primary" id="srch-scan-btn" data-i18n="srch.scanBtn">OCR İle Tara</button>
        </div>

        <div class="srch-results" id="srch-results"></div>

        <div class="ai-preview-footer">
          <span class="srch-status" id="srch-status"></span>
          <button type="button" class="win-btn win-btn-secondary" id="srch-cancel" data-i18n="aip.close">Kapat</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    watchLanguage(wrap, () => {
      if (this.el?.style.display !== 'none') this._renderResults();
    });
    this.input = wrap.querySelector('#srch-input');
    this.resultsEl = wrap.querySelector('#srch-results');
    this.statusEl = wrap.querySelector('#srch-status');
    this.scanBtn = wrap.querySelector('#srch-scan-btn');

    wrap.querySelector('#srch-close').addEventListener('click', () => this.close());
    wrap.querySelector('#srch-cancel').addEventListener('click', () => this.close());
    this.input.addEventListener('input', () => this._renderResults());
    this.scanBtn.addEventListener('click', () => this._scanFolder());
  }

  open(files = []) {
    this._ensureDom();
    this.files = Array.isArray(files) ? files.filter((f) => !f.isVideo) : [];
    this.el.style.display = 'flex';
    this.statusEl.textContent = t('srch.statusCount', { total: this.files.length, scanned: this.ocrIndex.size });
    this._renderResults();
    setTimeout(() => this.input.focus(), 40);
  }

  async _scanFolder() {
    if (this.isScanning || !this.api?.recognizeText) return;
    this.isScanning = true;
    this.scanBtn.disabled = true;
    let done = 0;

    for (const file of this.files) {
      if (!this.el || this.el.style.display === 'none') break;
      if (!this.ocrIndex.has(file.path)) {
        try {
          const res = await this.api.recognizeText(file.path);
          const fullText = (res?.lines || []).map((l) => l.text || '').join(' ').trim();
          this.ocrIndex.set(file.path, fullText);
        } catch {
          this.ocrIndex.set(file.path, '');
        }
      }
      done++;
      this.statusEl.textContent = t('srch.scanning', { done, total: this.files.length });
      if (done % 4 === 0) this._renderResults();
    }

    this.isScanning = false;
    this.scanBtn.disabled = false;
    this.statusEl.textContent = t('srch.done', { scanned: this.ocrIndex.size, total: this.files.length });
    this._renderResults();
  }

  _renderResults() {
    const q = (this.input?.value || '').trim().toLowerCase();
    const matches = [];

    for (const f of this.files) {
      const nameLower = (f.name || '').toLowerCase();
      const ocrText = this.ocrIndex.get(f.path) || '';
      const ocrLower = ocrText.toLowerCase();
      if (!q || nameLower.includes(q) || ocrLower.includes(q)) {
        matches.push({ file: f, ocrText });
      }
      if (matches.length >= 60) break;
    }

    if (matches.length === 0) {
      this.resultsEl.innerHTML = `<div class="srch-empty">${t('srch.empty')}${this.ocrIndex.size < this.files.length ? t('srch.emptyScanHint') : ''}</div>`;
      return;
    }

    this.resultsEl.innerHTML = '';
    for (const { file, ocrText } of matches) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'srch-row';
      const snippet = ocrText ? ocrText.slice(0, 110) : t('srch.onlyName');
      row.innerHTML = `
        <span class="srch-row-name"></span>
        <span class="srch-row-snippet"></span>
      `;
      row.querySelector('.srch-row-name').textContent = file.name;
      row.querySelector('.srch-row-snippet').textContent = snippet;
      row.addEventListener('click', () => {
        this.onSelectFile?.(file.path);
        this.close();
      });
      this.resultsEl.appendChild(row);
    }
  }

  close() {
    this.isScanning = false;
    if (this.el) this.el.style.display = 'none';
  }
}
