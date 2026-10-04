/**
 * Vuno Vision - Metadata & EXIF Panel Component
 * Step 7: Floating Acrylic/Mica Technical Inspection Panel
 */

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
  }

  renderInitialDom() {
    this.container.className = 'metadata-panel';
    this.container.style.display = 'none';
    this.container.innerHTML = `
      <div class="metadata-header">
        <div class="metadata-header-title">
          <svg viewBox="0 0 24 24" class="meta-icon"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
          <span>Görsel Bilgisi</span>
        </div>
        <button class="metadata-close-btn" id="metadata-close-btn" title="Kapat (I / ESC)">✕</button>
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
      this.bodyEl.innerHTML = `<div class="meta-empty">Görsel seçilmedi.</div>`;
      return;
    }

    const { basic, hasExif, exif, gps } = this.currentData;

    let html = `
      <section class="meta-section">
        <div class="meta-section-title">TEMEL DOSYA BİLGİSİ</div>
        <div class="meta-grid">
          <div class="meta-row"><span class="meta-label">Dosya Adı:</span><span class="meta-val" title="${basic.fileName}">${basic.fileName}</span></div>
          <div class="meta-row"><span class="meta-label">Format:</span><span class="meta-val highlight">${basic.format}</span></div>
          <div class="meta-row"><span class="meta-label">Boyut:</span><span class="meta-val">${basic.fileSize}</span></div>
          <div class="meta-row"><span class="meta-label">Çözünürlük:</span><span class="meta-val">${basic.width ? `${basic.width} × ${basic.height}` : '-'}</span></div>
          <div class="meta-row"><span class="meta-label">Megapiksel:</span><span class="meta-val">${basic.megapixels}</span></div>
        </div>
      </section>
    `;

    // EXIF Section
    if (hasExif && exif) {
      html += `
        <section class="meta-section">
          <div class="meta-section-title">KAMERA & ÇEKİM (EXIF)</div>
          <div class="meta-grid">
            ${exif.camera ? `<div class="meta-row"><span class="meta-label">Kamera:</span><span class="meta-val">${exif.camera}</span></div>` : ''}
            ${exif.lensModel ? `<div class="meta-row"><span class="meta-label">Lens:</span><span class="meta-val">${exif.lensModel}</span></div>` : ''}
            ${exif.dateTimeOriginal ? `<div class="meta-row"><span class="meta-label">Çekim Tarihi:</span><span class="meta-val">${exif.dateTimeOriginal}</span></div>` : ''}
            ${exif.exposureTime ? `<div class="meta-row"><span class="meta-label">Enstantane:</span><span class="meta-val">${exif.exposureTime}</span></div>` : ''}
            ${exif.fNumber ? `<div class="meta-row"><span class="meta-label">Diyafram:</span><span class="meta-val">${exif.fNumber}</span></div>` : ''}
            ${exif.iso ? `<div class="meta-row"><span class="meta-label">Hassasiyet:</span><span class="meta-val">${exif.iso}</span></div>` : ''}
            ${exif.focalLength ? `<div class="meta-row"><span class="meta-label">Odak:</span><span class="meta-val">${exif.focalLength}</span></div>` : ''}
            ${exif.orientation ? `<div class="meta-row"><span class="meta-label">Oryantasyon:</span><span class="meta-val">${exif.orientation}</span></div>` : ''}
          </div>
        </section>
      `;
    } else {
      html += `
        <section class="meta-section">
          <div class="meta-section-title">KAMERA (EXIF)</div>
          <div class="meta-dim">Bu görselde EXIF çekim verisi bulunmuyor.</div>
        </section>
      `;
    }

    // GPS Section (Strict privacy)
    if (gps && gps.hasGps) {
      html += `
        <section class="meta-section">
          <div class="meta-section-title">KONUM (GPS)</div>
          <div class="gps-card">
            <div class="gps-header">
              <span class="gps-badge">● ${gps.summary}</span>
              <button class="gps-toggle-btn" id="gps-toggle-btn">
                ${this.isGpsRevealed ? 'Gizle' : 'Göster'}
              </button>
            </div>
            ${this.isGpsRevealed ? `
              <div class="gps-details">
                <div class="meta-row"><span class="meta-label">Enlem (Lat):</span><span class="meta-val">${gps.latitude}°</span></div>
                <div class="meta-row"><span class="meta-label">Boylam (Lon):</span><span class="meta-val">${gps.longitude}°</span></div>
                ${gps.altitude ? `<div class="meta-row"><span class="meta-label">İrtifa:</span><span class="meta-val">${gps.altitude}</span></div>` : ''}
                <div class="gps-privacy-note">🔒 Gizlilik: Konum verisi yalnızca yerel gösterilmektedir.</div>
              </div>
            ` : ''}
          </div>
        </section>
      `;
    }

    this.bodyEl.innerHTML = html;

    // Attach GPS reveal toggle listener
    const gpsToggle = this.bodyEl.querySelector('#gps-toggle-btn');
    if (gpsToggle) {
      gpsToggle.addEventListener('click', () => {
        this.isGpsRevealed = !this.isGpsRevealed;
        this.renderContent();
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
