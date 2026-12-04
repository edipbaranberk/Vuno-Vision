/**
 * Vuno Vision - Metadata & EXIF Panel Component
 * Step 7: Floating Acrylic/Mica Technical Inspection Panel
 */

import { t, watchLanguage } from '../core/i18n.js';

export class MetadataPanel {
  /**
   * @param {HTMLElement} container 
   */
  constructor(container) {
    this.container = container;
    this.isVisible = false;
    this.isGpsRevealed = false;
    this.currentData = null;

    this.renderInitialDom();
    this.bindEvents();
    watchLanguage(this.container, () => this.renderContent());
  }

  renderInitialDom() {
    this.container.className = 'metadata-panel';
    this.container.style.display = 'none';
    this.container.innerHTML = `
      <div class="metadata-header">
        <div class="metadata-header-title">
          <svg viewBox="0 0 24 24" class="meta-icon"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
          <span data-i18n="meta.title">Görsel bilgisi</span>
        </div>
        <button class="metadata-close-btn" id="metadata-close-btn" data-i18n-title="common.closeEsc" title="Kapat (ESC)">✕</button>
      </div>

      <div class="metadata-body" id="metadata-body">
        <!-- Content will be injected dynamically -->
      </div>
    `;

    this.bodyEl = this.container.querySelector('#metadata-body');
    this.closeBtn = this.container.querySelector('#metadata-close-btn');
  }

  bindEvents() {
    this.closeBtn?.addEventListener('click', () => {
      this.hide();
    });

    // Close on ESC handled in orchestrator or locally
    this.container.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  /**
   * Update panel with metadata
   * @param {object} data Result from MetadataReader
   */
  setMetadata(data) {
    this.currentData = data;
    this.isGpsRevealed = false; // Always reset GPS privacy toggle on new image
    this.renderContent();
  }

  renderContent() {
    if (!this.bodyEl) return;
    if (!this.currentData) {
      this.bodyEl.innerHTML = `<div class="meta-empty">${t('meta.empty')}</div>`;
      return;
    }

    const { basic, hasExif, exif, gps, provenance } = this.currentData;

    let html = `
      <section class="meta-section">
        <div class="meta-section-title">${t('meta.fileSection')}</div>
        <div class="meta-grid">
          <div class="meta-row"><span class="meta-label">${t('meta.fileName')}</span><span class="meta-val" title="${basic.fileName}">${basic.fileName}</span></div>
          <div class="meta-row"><span class="meta-label">${t('meta.format')}</span><span class="meta-val highlight">${basic.format}</span></div>
          <div class="meta-row"><span class="meta-label">${t('meta.size')}</span><span class="meta-val">${basic.fileSize}</span></div>
          <div class="meta-row"><span class="meta-label">${t('meta.resolution')}</span><span class="meta-val">${basic.width ? `${basic.width} × ${basic.height}` : '-'}</span></div>
          <div class="meta-row"><span class="meta-label">${t('meta.megapixels')}</span><span class="meta-val">${basic.megapixels}</span></div>
        </div>
      </section>
    `;

    // Content Credentials / AI Origin Section
    if (provenance && provenance.status !== 'unknown') {
      const badgeClass = provenance.status === 'ai'
        ? 'provenance-badge is-ai'
        : provenance.status === 'c2pa'
          ? 'provenance-badge is-c2pa'
          : 'provenance-badge is-camera';
      const badgeTitle = provenance.status === 'ai'
        ? t('meta.provenanceAi')
        : provenance.status === 'c2pa'
          ? t('meta.provenanceC2pa')
          : t('meta.provenanceCamera');
      html += `
        <section class="meta-section">
          <div class="meta-section-title">${t('meta.provenanceTitle')}</div>
          <div class="${badgeClass}">
            <span class="provenance-dot"></span>
            <div class="provenance-text">
              <strong>${badgeTitle}</strong>
              ${provenance.tool ? `<span>${provenance.tool}</span>` : ''}
            </div>
          </div>
        </section>
      `;
    }

    // EXIF Section
    if (hasExif && exif) {
      html += `
        <section class="meta-section">
          <div class="meta-section-title">${t('meta.exifSection')}</div>
          <div class="meta-grid">
            ${exif.camera ? `<div class="meta-row"><span class="meta-label">${t('meta.camera')}</span><span class="meta-val">${exif.camera}</span></div>` : ''}
            ${exif.lensModel ? `<div class="meta-row"><span class="meta-label">${t('meta.lens')}</span><span class="meta-val">${exif.lensModel}</span></div>` : ''}
            ${exif.dateTimeOriginal ? `<div class="meta-row"><span class="meta-label">${t('meta.taken')}</span><span class="meta-val">${exif.dateTimeOriginal}</span></div>` : ''}
            ${exif.exposureTime ? `<div class="meta-row"><span class="meta-label">${t('meta.shutter')}</span><span class="meta-val">${exif.exposureTime}</span></div>` : ''}
            ${exif.fNumber ? `<div class="meta-row"><span class="meta-label">${t('meta.aperture')}</span><span class="meta-val">${exif.fNumber}</span></div>` : ''}
            ${exif.iso ? `<div class="meta-row"><span class="meta-label">${t('meta.iso')}</span><span class="meta-val">${exif.iso}</span></div>` : ''}
            ${exif.focalLength ? `<div class="meta-row"><span class="meta-label">${t('meta.focal')}</span><span class="meta-val">${exif.focalLength}</span></div>` : ''}
            ${exif.orientation ? `<div class="meta-row"><span class="meta-label">${t('meta.orientation')}</span><span class="meta-val">${exif.orientation}</span></div>` : ''}
          </div>
        </section>
      `;
    } else {
      html += `
        <section class="meta-section">
          <div class="meta-section-title">${t('meta.exifMissingTitle')}</div>
          <div class="meta-dim">${t('meta.noExif')}</div>
        </section>
      `;
    }

    // GPS Section (Strict privacy)
    if (gps && gps.hasGps) {
      html += `
        <section class="meta-section">
          <div class="meta-section-title">${t('meta.gps')}</div>
          <div class="gps-card">
            <div class="gps-header">
              <span class="gps-badge">● ${gps.summary}</span>
              <button class="gps-toggle-btn" id="gps-toggle-btn">
                ${this.isGpsRevealed ? t('meta.hide') : t('meta.show')}
              </button>
            </div>
            ${this.isGpsRevealed ? `
              <div class="gps-details">
                <div class="meta-row"><span class="meta-label">${t('meta.lat')}</span><span class="meta-val">${gps.latitude}°</span></div>
                <div class="meta-row"><span class="meta-label">${t('meta.lon')}</span><span class="meta-val">${gps.longitude}°</span></div>
                ${gps.altitude ? `<div class="meta-row"><span class="meta-label">${t('meta.altitude')}</span><span class="meta-val">${gps.altitude}</span></div>` : ''}
                <div class="gps-privacy-note">${t('meta.gpsNote')}</div>
              </div>
            ` : ''}
          </div>
        </section>
      `;
    }

    // Clean Copy (Privacy Stripper) button
    html += `
      <section class="meta-section">
        <button type="button" class="meta-clean-copy-btn" id="meta-clean-copy-btn">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          <span>${t('meta.cleanCopy')}</span>
        </button>
      </section>
    `;

    this.bodyEl.innerHTML = html;

    // Attach GPS reveal toggle listener
    const gpsToggle = this.bodyEl.querySelector('#gps-toggle-btn');
    if (gpsToggle) {
      gpsToggle.addEventListener('click', () => {
        this.isGpsRevealed = !this.isGpsRevealed;
        this.renderContent();
      });
    }

    const cleanBtn = this.bodyEl.querySelector('#meta-clean-copy-btn');
    if (cleanBtn) {
      cleanBtn.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('vuno:clean-copy'));
      });
    }
  }

  show() {
    this.isVisible = true;
    this.container.style.display = 'flex';
    requestAnimationFrame(() => {
      this.container.classList.add('visible');
    });
  }

  hide() {
    this.isVisible = false;
    this.container.classList.remove('visible');
    setTimeout(() => {
      if (!this.isVisible) {
        this.container.style.display = 'none';
      }
    }, 200);
  }

  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }
}
