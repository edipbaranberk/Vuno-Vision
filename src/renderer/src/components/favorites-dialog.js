/**
 * Vuno Vision — Photo Culling & Favorites Manager
 * Mark favorite photos while browsing (Shift+F or Command Palette)
 * and copy all selected favorites into a separate folder in 1 click.
 */

import { t, watchLanguage } from '../core/i18n.js';

const STORAGE_KEY = 'vuno_favorites_v1';

export class FavoritesDialog {
  constructor(api, onSelectFile, onToast) {
    this.api = api;
    this.onSelectFile = onSelectFile;
    this.onToast = onToast;
    this.el = null;
    this.favorites = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this.favorites)));
    } catch {}
  }

  has(filePath) {
    return this.favorites.has(filePath);
  }

  toggle(filePath) {
    if (!filePath) return { added: false, count: this.favorites.size };
    let added = false;
    if (this.favorites.has(filePath)) {
      this.favorites.delete(filePath);
    } else {
      this.favorites.add(filePath);
      added = true;
    }
    this._save();
    return { added, count: this.favorites.size };
  }

  _ensureDom() {
    if (this.el) return;
    const wrap = document.createElement('div');
    wrap.className = 'ai-preview-overlay';
    wrap.style.display = 'none';
    wrap.innerHTML = `
      <div class="ai-preview-card" style="width: min(640px, 92vw);">
        <div class="ai-preview-header">
          <div>
            <div class="ai-preview-title" data-i18n="fav.title">Favori Fotoğraflar (Ayıklama Modu)</div>
            <div class="ai-preview-sub" id="fav-sub"></div>
          </div>
          <button type="button" class="ai-preview-close" id="fav-close">✕</button>
        </div>
        <div class="srch-results" id="fav-list"></div>
        <div class="ai-preview-footer">
          <button type="button" class="win-btn win-btn-secondary" id="fav-clear" data-i18n="fav.clear">Listeyi Temizle</button>
          <div class="ai-preview-actions">
            <button type="button" class="win-btn win-btn-secondary" id="fav-cancel" data-i18n="aip.close">Kapat</button>
            <button type="button" class="win-btn win-btn-primary" id="fav-copy-folder" data-i18n="fav.copyFolder">Klasöre Kopyala</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    this.subEl = wrap.querySelector('#fav-sub');
    this.listEl = wrap.querySelector('#fav-list');
    this.btnCopyFolder = wrap.querySelector('#fav-copy-folder');

    wrap.querySelector('#fav-close').addEventListener('click', () => this.close());
    wrap.querySelector('#fav-cancel').addEventListener('click', () => this.close());
    wrap.querySelector('#fav-clear').addEventListener('click', () => {
      this.favorites.clear();
      this._save();
      this._render();
    });
    this.btnCopyFolder.addEventListener('click', () => this._copyToFolder());
    watchLanguage(wrap, () => this._render());
  }

  open() {
    this._ensureDom();
    this._render();
    this.el.style.display = 'flex';
  }

  _render() {
    if (!this.el) return;
    const arr = Array.from(this.favorites);
    this.subEl.textContent = t('fav.sub', { count: arr.length });
    this.btnCopyFolder.disabled = arr.length === 0;

    if (arr.length === 0) {
      this.listEl.innerHTML = `<div class="srch-empty">${t('fav.empty')}</div>`;
      return;
    }

    this.listEl.innerHTML = '';
    for (const filePath of arr) {
      const name = filePath.split(/[\\/]/).pop();
      const row = document.createElement('div');
      row.className = 'srch-row fav-row';
      row.innerHTML = `
        <div class="fav-row-main">
          <span class="srch-row-name">★ ${name}</span>
          <span class="srch-row-snippet">${filePath}</span>
        </div>
        <button type="button" class="ai-preview-close fav-remove" title="Remove">✕</button>
      `;
      row.querySelector('.fav-row-main').addEventListener('click', () => {
        this.onSelectFile?.(filePath);
        this.close();
      });
      row.querySelector('.fav-remove').addEventListener('click', (e) => {
        e.stopPropagation();
        this.favorites.delete(filePath);
        this._save();
        this._render();
      });
      this.listEl.appendChild(row);
    }
  }

  async _copyToFolder() {
    const arr = Array.from(this.favorites);
    if (arr.length === 0 || !this.api?.selectExportFolder || !this.api?.copyFilesToFolder) return;
    const destDir = await this.api.selectExportFolder();
    if (!destDir) return;
    const res = await this.api.copyFilesToFolder(arr, destDir);
    if (res?.success) {
      this.onToast?.(t('fav.copied', { count: res.copied }));
      this.api.openFolderInExplorer?.(destDir);
      this.close();
    }
  }

  close() {
    if (this.el) this.el.style.display = 'none';
  }
}
