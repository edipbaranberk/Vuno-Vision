/**
 * Vuno Vision - Offline Image Compressor / Optimizer Component
 * High performance, 100% local hardware-accelerated image compression (WebP, AVIF, JPEG, PNG).
 */

import { t, watchLanguage } from '../core/i18n.js';

export class CompressorDialog {
  constructor(container, options = {}) {
    this.container = container;
    this.onSave = options.onSave || null;
    this.onCopy = options.onCopy || null;
    this.onOverwrite = options.onOverwrite || null;

    this.isOpen = false;
    this.currentImage = null;
    this.currentFile = null;
    this.compressedBlob = null;
    this.compressedDataUrl = null;

    this.format = 'webp';
    this.quality = 0.80; // 80%
    this.scale = 1.0;    // 100%

    this.initDOM();
  }

  initDOM() {
    this.el = document.createElement('div');
    this.el.className = 'compressor-overlay';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="compressor-dialog">
        <div class="compressor-header">
          <div class="compressor-title-group">
            <div class="compressor-icon-glow">⚡</div>
            <div>
              <h2 class="compressor-title" data-i18n="comp.title">Boyutu küçült</h2>
              <p class="compressor-subtitle" data-i18n="comp.subtitle">Sıkıştırma bu bilgisayarda yapılır.</p>
            </div>
          </div>
          <button type="button" class="compressor-close-btn" id="comp-close">&times;</button>
        </div>

        <div class="compressor-content">
          <!-- Left Controls Column -->
          <div class="compressor-sidebar">
            <!-- Format Selector -->
            <div class="comp-control-group">
              <label class="comp-label" data-i18n="comp.format">Hedef biçim</label>
              <div class="comp-format-grid">
                <button type="button" class="comp-format-btn active" data-format="webp">WebP <span class="format-badge" data-i18n="comp.recommended">Önerilen</span></button>
                <button type="button" class="comp-format-btn" data-format="avif">AVIF <span class="format-badge" data-i18n="comp.modern">Yeni</span></button>
                <button type="button" class="comp-format-btn" data-format="jpeg">JPEG</button>
                <button type="button" class="comp-format-btn" data-format="png">PNG</button>
              </div>
            </div>

            <!-- Quality Slider -->
            <div class="comp-control-group" id="comp-quality-group">
              <div class="comp-label-row">
                <label class="comp-label" data-i18n="comp.visualQuality">Görsel kalite</label>
                <span class="comp-val-badge" id="comp-quality-val">80%</span>
              </div>
              <input type="range" class="comp-slider" id="comp-quality-slider" min="10" max="100" value="80" />
              <div class="comp-hint" data-i18n="comp.qualityHint">%80 çoğu fotoğrafta belirgin kayıp olmadan iyi küçültür.</div>
            </div>

            <!-- Resolution Scale -->
            <div class="comp-control-group">
              <div class="comp-label-row">
                <label class="comp-label" data-i18n="comp.scale">Çözünürlük ölçeği</label>
                <span class="comp-val-badge" id="comp-scale-val" data-i18n="comp.scaleOriginal">%100 (orijinal)</span>
              </div>
              <div class="comp-scale-pills">
                <button type="button" class="comp-scale-btn active" data-scale="1.0">%100</button>
                <button type="button" class="comp-scale-btn" data-scale="0.8">%80</button>
                <button type="button" class="comp-scale-btn" data-scale="0.6">%60</button>
                <button type="button" class="comp-scale-btn" data-scale="0.5">%50</button>
              </div>
            </div>

            <!-- Live Savings Stat Card -->
            <div class="comp-stats-card">
              <div class="comp-stat-row">
                <span class="comp-stat-lbl" data-i18n="comp.origSize">Orijinal boyut</span>
                <span class="comp-stat-val" id="comp-orig-size">0 KB</span>
              </div>
              <div class="comp-stat-row">
                <span class="comp-stat-lbl" data-i18n="comp.newSize">Yeni boyut</span>
                <span class="comp-stat-val comp-highlight" id="comp-new-size">0 KB</span>
              </div>
              <div class="comp-saving-badge" id="comp-saving-badge">
                <span class="saving-num" id="comp-saving-pct">-0%</span>
                <span class="saving-txt" data-i18n="comp.smaller">Daha küçük</span>
              </div>
            </div>
          </div>

          <!-- Right Preview Area -->
          <div class="compressor-preview-area">
            <div class="comp-preview-tabs">
              <span class="preview-mode-lbl" data-i18n="comp.preview">Önizleme</span>
              <button type="button" class="preview-tab active" id="tab-compressed" data-i18n="comp.compressed">Sıkıştırılmış</button>
              <button type="button" class="preview-tab" id="tab-original" data-i18n="comp.original">Orijinal</button>
            </div>

            <div class="comp-preview-viewport" id="comp-preview-viewport">
              <img id="comp-preview-img" class="comp-preview-img" alt="Compressed preview" />
            </div>

            <div class="comp-preview-footer">
              <span id="comp-preview-dims">0 x 0 piksel</span>
              <span class="comp-preview-tag" id="comp-preview-tag">WebP • Kalite %80</span>
            </div>
          </div>
        </div>

        <div class="compressor-footer">
          <button type="button" class="comp-btn comp-btn-secondary" id="comp-cancel" data-i18n="common.close">Kapat</button>
          <div class="comp-footer-actions">
            <button type="button" class="comp-btn comp-btn-copy" id="comp-copy">
              <span data-i18n="common.copy">Panoya kopyala</span>
            </button>
            <button type="button" class="comp-btn comp-btn-primary" id="comp-save">
              <span data-i18n="common.saveAs">Farklı Kaydet...</span>
            </button>
          </div>
        </div>
      </div>
    `;

    this.container.appendChild(this.el);
    this.bindEvents();
    watchLanguage(this.el);
  }

  bindEvents() {
    this.el.querySelector('#comp-close').addEventListener('click', () => this.hide());
    this.el.querySelector('#comp-cancel').addEventListener('click', () => this.hide());

    // Format selection
    const formatBtns = this.el.querySelectorAll('.comp-format-btn');
    formatBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        formatBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.format = btn.dataset.format;
        const qGroup = this.el.querySelector('#comp-quality-group');
        qGroup.style.display = this.format === 'png' ? 'none' : 'block';
        this.processCompression();
      });
    });

    // Quality slider
    const qSlider = this.el.querySelector('#comp-quality-slider');
    const qVal = this.el.querySelector('#comp-quality-val');
    qSlider.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      this.quality = v / 100;
      qVal.textContent = `${v}%`;
      this.processCompression();
    });

    // Scale buttons
    const scaleBtns = this.el.querySelectorAll('.comp-scale-btn');
    scaleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        scaleBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.scale = parseFloat(btn.dataset.scale);
        this.el.querySelector('#comp-scale-val').textContent = this.scale === 1 ? t('comp.scaleOriginal') : `%${Math.round(this.scale * 100)}`;
        this.processCompression();
      });
    });

    // Preview tabs
    const tabComp = this.el.querySelector('#tab-compressed');
    const tabOrig = this.el.querySelector('#tab-original');
    const previewImg = this.el.querySelector('#comp-preview-img');

    tabComp.addEventListener('click', () => {
      tabComp.classList.add('active');
      tabOrig.classList.remove('active');
      if (this.compressedDataUrl) previewImg.src = this.compressedDataUrl;
    });

    tabOrig.addEventListener('click', () => {
      tabOrig.classList.add('active');
      tabComp.classList.remove('active');
      if (this.currentImage) previewImg.src = this.currentImage.src;
    });

    // Actions
    this.el.querySelector('#comp-copy').addEventListener('click', () => {
      if (this.compressedDataUrl && this.onCopy) {
        this.onCopy(this.compressedDataUrl);
      }
    });

    this.el.querySelector('#comp-save').addEventListener('click', () => {
      if (this.compressedBlob && this.onSave) {
        const ext = this.format === 'jpeg' ? 'jpg' : this.format;
        const baseName = this.currentFile ? this.currentFile.name.replace(/\.[^/.]+$/, "") : "image";
        this.onSave({
          blob: this.compressedBlob,
          dataUrl: this.compressedDataUrl,
          suggestedName: `${baseName}_optimized.${ext}`,
          format: this.format
        });
      }
    });
  }

  /**
   * Open the compressor dialog
   * @param {HTMLImageElement} imageElem - Loaded HTMLImageElement
   * @param {Object} fileInfo - Current file information
   */
  show(imageElem, fileInfo) {
    if (!imageElem) return;
    this.currentImage = imageElem;
    this.currentFile = fileInfo;
    this.isOpen = true;
    this.el.style.display = 'flex';

    const origSize = fileInfo?.size || 0;
    this.el.querySelector('#comp-orig-size').textContent = this.formatBytes(origSize);

    this.processCompression();
  }

  hide() {
    this.isOpen = false;
    this.el.style.display = 'none';
  }

  async processCompression() {
    if (!this.currentImage) return;

    const naturalWidth = this.currentImage.naturalWidth || this.currentImage.width;
    const naturalHeight = this.currentImage.naturalHeight || this.currentImage.height;

    const targetW = Math.max(16, Math.round(naturalWidth * this.scale));
    const targetH = Math.max(16, Math.round(naturalHeight * this.scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');

    // High quality bicubic downscaling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.currentImage, 0, 0, targetW, targetH);

    let mimeType = 'image/webp';
    if (this.format === 'jpeg') mimeType = 'image/jpeg';
    else if (this.format === 'avif') mimeType = 'image/avif';
    else if (this.format === 'png') mimeType = 'image/png';

    canvas.toBlob((blob) => {
      if (!blob) {
        // Fallback to webp if avif not supported
        canvas.toBlob((fbBlob) => {
          this.handleCompressedResult(fbBlob, targetW, targetH);
        }, 'image/webp', this.quality);
        return;
      }
      this.handleCompressedResult(blob, targetW, targetH);
    }, mimeType, this.quality);
  }

  handleCompressedResult(blob, width, height) {
    this.compressedBlob = blob;
    const url = URL.createObjectURL(blob);
    this.compressedDataUrl = url;

    const previewImg = this.el.querySelector('#comp-preview-img');
    const tabComp = this.el.querySelector('#tab-compressed');
    if (tabComp.classList.contains('active')) {
      previewImg.src = url;
    }

    // Update stats
    const newSizeBytes = blob.size;
    this.el.querySelector('#comp-new-size').textContent = this.formatBytes(newSizeBytes);
    this.el.querySelector('#comp-preview-dims').textContent = t('comp.pixels', { w: width, h: height });
    this.el.querySelector('#comp-preview-tag').textContent = t('comp.tag', { format: this.format.toUpperCase(), quality: Math.round(this.quality * 100) });

    const origSizeBytes = this.currentFile?.size || (this.currentImage.src.length * 0.75);
    const savingPct = Math.round(((origSizeBytes - newSizeBytes) / origSizeBytes) * 100);

    const savingNum = this.el.querySelector('#comp-saving-pct');
    const savingBadge = this.el.querySelector('#comp-saving-badge');

    const savingTxt = this.el.querySelector('.saving-txt');
    if (savingPct > 0) {
      savingNum.textContent = `-${savingPct}%`;
      savingBadge.className = 'comp-saving-badge comp-saving-good';
      if (savingTxt) savingTxt.textContent = t('comp.smaller');
    } else {
      savingNum.textContent = `+${Math.abs(savingPct)}%`;
      savingBadge.className = 'comp-saving-badge comp-saving-neutral';
      if (savingTxt) savingTxt.textContent = t('comp.larger');
    }
  }

  formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(2) + ' ' + sizes[i];
  }
}
