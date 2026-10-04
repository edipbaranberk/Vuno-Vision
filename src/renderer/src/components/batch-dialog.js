/**
 * Vuno Vision - Batch Converter Modal Dialog Component
 * Step 13 / 2026+: High-End Glassmorphic Multi-Format Batch Wizard
 */

import { BatchConverterEngine } from '../core/batch-converter-engine.js';

export class BatchDialog {
  /**
   * @param {HTMLElement} container 
   * @param {import('../core/image-loader.js').ImageLoader} loader 
   * @param {function} [onBatchComplete] 
   */
  constructor(container, loader, onBatchComplete) {
    this.container = container;
    this.loader = loader;
    this.onBatchComplete = onBatchComplete;

    this.isOpen = false;
    this.isConverting = false;
    this.abortController = null;

    // Files state
    this.galleryFiles = [];
    this.customFiles = [];
    this.activeDirectory = '';
    this.selectedFilter = 'all';

    // Settings state
    this.targetFormat = 'jpeg';
    this.quality = 90;
    this.resizeMode = 'original';
    this.customEdge = 1920;
    this.namingPattern = 'name';
    this.destinationMode = 'subfolder'; // 'subfolder' | 'custom'
    this.customOutputDir = '';
    this.lastExportDir = '';

    this.buildDOM();
    this.bindEvents();
  }

  buildDOM() {
    this.container.innerHTML = `
      <div class="batch-dialog-backdrop" id="batch-backdrop" style="display: none;">
        <div class="batch-dialog-card" role="dialog" aria-modal="true" aria-labelledby="batch-title">
          
          <!-- Header -->
          <div class="batch-header">
            <div class="batch-title-wrapper">
              <svg viewBox="0 0 24 24" class="batch-title-icon">
                <rect x="3" y="3" width="13" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"></rect>
                <path d="M7 17h11a2 2 0 0 0 2-2V7" fill="none" stroke="currentColor" stroke-width="2"></path>
                <polyline points="13 7 16 10 13 13" fill="none" stroke="currentColor" stroke-width="2"></polyline>
              </svg>
              <h3 class="batch-title" id="batch-title">Toplu Görsel Dönüştürücü</h3>
              <span class="batch-count-badge" id="batch-total-badge">0 Görsel</span>
            </div>
            <button class="batch-close-btn" id="batch-btn-close" title="Kapat (ESC)">&times;</button>
          </div>

          <!-- Content: Step 1 Configuration View -->
          <div class="batch-body" id="batch-body-config">
            
            <!-- Source Filter Chips & Add Button -->
            <div class="batch-section">
              <div class="batch-section-header">
                <span class="batch-section-label">Kaynak Dosyalar</span>
                <button type="button" class="batch-add-files-btn" id="batch-btn-add-files">
                  <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>Dosya Ekle...</span>
                </button>
              </div>
              <div class="batch-filter-pills" id="batch-filter-pills">
                <button type="button" class="batch-filter-pill active" data-filter="all">Tümü (<span id="cnt-all">0</span>)</button>
                <button type="button" class="batch-filter-pill" data-filter="heic">HEIC (<span id="cnt-heic">0</span>)</button>
                <button type="button" class="batch-filter-pill" data-filter="raw">RAW (<span id="cnt-raw">0</span>)</button>
                <button type="button" class="batch-filter-pill" data-filter="standard">Standart (<span id="cnt-standard">0</span>)</button>
              </div>
            </div>

            <!-- Target Format & Quality Slider -->
            <div class="batch-section">
              <span class="batch-section-label">Hedef Çıktı Formatı</span>
              <div class="batch-format-row">
                <div class="batch-format-pills" id="batch-format-pills">
                  <button type="button" class="format-pill active" data-format="jpeg">JPEG</button>
                  <button type="button" class="format-pill" data-format="png">PNG</button>
                  <button type="button" class="format-pill" data-format="webp">WebP</button>
                </div>
                <div class="batch-quality-box" id="batch-quality-box">
                  <div class="batch-quality-header">
                    <span class="batch-quality-label">Kalite:</span>
                    <span class="batch-quality-val" id="batch-quality-val">90%</span>
                  </div>
                  <input type="range" class="batch-slider" id="batch-quality-slider" min="10" max="100" value="90">
                </div>
              </div>
            </div>

            <!-- Resize Engine -->
            <div class="batch-section">
              <span class="batch-section-label">Boyutlandırma & Çözünürlük</span>
              <div class="batch-resize-row">
                <select class="batch-select" id="batch-resize-select">
                  <option value="original" selected>Orijinal Boyut (Değiştirme)</option>
                  <option value="scale-75">%75 Ölçeklendir</option>
                  <option value="scale-50">%50 Ölçeklendir</option>
                  <option value="scale-25">%25 Ölçeklendir</option>
                  <option value="fit-1080">Full HD (Maks. 1920 px)</option>
                  <option value="fit-1440">2K QHD (Maks. 2560 px)</option>
                  <option value="fit-4k">4K UHD (Maks. 3840 px)</option>
                  <option value="custom-edge">Özel Maksimum Kenar...</option>
                </select>
                <input type="number" class="batch-custom-edge-input" id="batch-custom-edge" placeholder="1920" min="100" max="16000" style="display: none;">
              </div>
            </div>

            <!-- Destination Folder -->
            <div class="batch-section">
              <span class="batch-section-label">Hedef Klasör</span>
              <div class="batch-dest-options">
                <label class="batch-radio-label">
                  <input type="radio" name="batch-dest" value="subfolder" checked id="dest-radio-subfolder">
                  <span>Mevcut klasörde <code>/Vuno_Exports/</code> oluştur</span>
                </label>
                <label class="batch-radio-label">
                  <input type="radio" name="batch-dest" value="custom" id="dest-radio-custom">
                  <span>Özel Klasör:</span>
                </label>
                <div class="batch-custom-dir-row" id="batch-custom-dir-row" style="display: none;">
                  <input type="text" class="batch-dir-input" id="batch-dir-input" readonly placeholder="Henüz bir klasör seçilmedi">
                  <button type="button" class="batch-browse-btn" id="batch-btn-browse-dir">Gözat...</button>
                </div>
              </div>
            </div>

            <!-- Privacy & Notice Box -->
            <div class="batch-privacy-box">
              <svg viewBox="0 0 24 24" class="privacy-icon"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>
              <div class="privacy-desc">
                <strong>Gizlilik Koruması:</strong> Çıktılardan GPS koordinatları ve cihaz seri numaraları otomatik arındırılır. Orijinal dosyalarınız asla silinmez veya üzerine yazılmaz.
              </div>
            </div>

            <!-- Error Banner -->
            <div class="batch-error-banner" id="batch-error-banner" style="display: none;"></div>

          </div>

          <!-- Content: Step 2 Live Progress View -->
          <div class="batch-body" id="batch-body-progress" style="display: none;">
            <div class="batch-progress-wrapper">
              <div class="batch-progress-radial">
                <span class="batch-progress-percent" id="batch-progress-percent">0%</span>
              </div>
              <div class="batch-progress-bar-track">
                <div class="batch-progress-bar-fill" id="batch-progress-fill" style="width: 0%;"></div>
              </div>
              <div class="batch-current-file" id="batch-current-file">İşleniyor...</div>
              
              <div class="batch-stats-grid">
                <div class="batch-stat-card">
                  <span class="stat-label">İşlenen</span>
                  <span class="stat-value" id="batch-stat-count">0 / 0</span>
                </div>
                <div class="batch-stat-card">
                  <span class="stat-label">Ortalama Hız</span>
                  <span class="stat-value" id="batch-stat-speed">- ms/dosya</span>
                </div>
                <div class="batch-stat-card">
                  <span class="stat-label">Yazılan Boyut</span>
                  <span class="stat-value" id="batch-stat-bytes">0 MB</span>
                </div>
                <div class="batch-stat-card">
                  <span class="stat-label">Tahmini Kalan</span>
                  <span class="stat-value" id="batch-stat-remaining">-</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Content: Step 3 Completed View -->
          <div class="batch-body" id="batch-body-complete" style="display: none;">
            <div class="batch-complete-wrapper">
              <div class="batch-success-icon-wrap">
                <svg viewBox="0 0 24 24" class="batch-success-icon"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </div>
              <h4 class="batch-complete-title">Dönüştürme Tamamlandı!</h4>
              <p class="batch-complete-subtitle" id="batch-complete-subtitle">Tüm görseller başarıyla dışa aktarıldı.</p>
              
              <div class="batch-summary-box">
                <div class="summary-item">
                  <span class="summary-label">Başarılı:</span>
                  <span class="summary-val text-success" id="batch-summary-success">0</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">Hatalı / Atlanan:</span>
                  <span class="summary-val text-muted" id="batch-summary-failed">0</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">Toplam Yazılan:</span>
                  <span class="summary-val" id="batch-summary-bytes">0 MB</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">Toplam Süre:</span>
                  <span class="summary-val" id="batch-summary-duration">0 sn</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="batch-footer">
            <div class="footer-left">
              <span class="batch-footer-hint" id="batch-footer-hint">Seçili format: JPEG (%90 kalite)</span>
            </div>
            <div class="footer-right" id="batch-footer-btns-config">
              <button type="button" class="batch-btn btn-secondary" id="batch-btn-cancel">Vazgeç</button>
              <button type="button" class="batch-btn btn-primary" id="batch-btn-start">
                <svg viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                <span id="batch-btn-start-text">Dönüştürmeyi Başlat</span>
              </button>
            </div>
            <div class="footer-right" id="batch-footer-btns-progress" style="display: none;">
              <button type="button" class="batch-btn btn-danger" id="batch-btn-abort">İptal Et</button>
            </div>
            <div class="footer-right" id="batch-footer-btns-complete" style="display: none;">
              <button type="button" class="batch-btn btn-secondary" id="batch-btn-new">Yeni Dönüştürme</button>
              <button type="button" class="batch-btn btn-primary" id="batch-btn-reveal">
                <svg viewBox="0 0 24 24"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"></path></svg>
                Klasörde Göster
              </button>
              <button type="button" class="batch-btn btn-secondary" id="batch-btn-done">Kapat</button>
            </div>
          </div>

        </div>
      </div>
    `;

    // Elements
    this.backdrop = this.container.querySelector('#batch-backdrop');
    this.btnClose = this.container.querySelector('#batch-btn-close');
    this.totalBadge = this.container.querySelector('#batch-total-badge');

    // Sections
    this.bodyConfig = this.container.querySelector('#batch-body-config');
    this.bodyProgress = this.container.querySelector('#batch-body-progress');
    this.bodyComplete = this.container.querySelector('#batch-body-complete');

    // Buttons & Inputs
    this.btnAddFiles = this.container.querySelector('#batch-btn-add-files');
    this.filterPills = this.container.querySelectorAll('.batch-filter-pill');
    this.cntAll = this.container.querySelector('#cnt-all');
    this.cntHeic = this.container.querySelector('#cnt-heic');
    this.cntRaw = this.container.querySelector('#cnt-raw');
    this.cntStandard = this.container.querySelector('#cnt-standard');

    this.formatPills = this.container.querySelectorAll('#batch-format-pills .format-pill');
    this.qualityBox = this.container.querySelector('#batch-quality-box');
    this.qualitySlider = this.container.querySelector('#batch-quality-slider');
    this.qualityVal = this.container.querySelector('#batch-quality-val');

    this.resizeSelect = this.container.querySelector('#batch-resize-select');
    this.customEdgeInput = this.container.querySelector('#batch-custom-edge');

    this.destSubfolder = this.container.querySelector('#dest-radio-subfolder');
    this.destCustom = this.container.querySelector('#dest-radio-custom');
    this.customDirRow = this.container.querySelector('#batch-custom-dir-row');
    this.dirInput = this.container.querySelector('#batch-dir-input');
    this.btnBrowseDir = this.container.querySelector('#batch-btn-browse-dir');

    this.errorBanner = this.container.querySelector('#batch-error-banner');
    this.footerHint = this.container.querySelector('#batch-footer-hint');

    // Progress elements
    this.progressPercent = this.container.querySelector('#batch-progress-percent');
    this.progressFill = this.container.querySelector('#batch-progress-fill');
    this.currentFile = this.container.querySelector('#batch-current-file');
    this.statCount = this.container.querySelector('#batch-stat-count');
    this.statSpeed = this.container.querySelector('#batch-stat-speed');
    this.statBytes = this.container.querySelector('#batch-stat-bytes');
    this.statRemaining = this.container.querySelector('#batch-stat-remaining');

    // Complete elements
    this.completeSubtitle = this.container.querySelector('#batch-complete-subtitle');
    this.summarySuccess = this.container.querySelector('#batch-summary-success');
    this.summaryFailed = this.container.querySelector('#batch-summary-failed');
    this.summaryBytes = this.container.querySelector('#batch-summary-bytes');
    this.summaryDuration = this.container.querySelector('#batch-summary-duration');

    // Footer button groups
    this.footerConfig = this.container.querySelector('#batch-footer-btns-config');
    this.footerProgress = this.container.querySelector('#batch-footer-btns-progress');
    this.footerComplete = this.container.querySelector('#batch-footer-btns-complete');

    this.btnCancel = this.container.querySelector('#batch-btn-cancel');
    this.btnStart = this.container.querySelector('#batch-btn-start');
    this.btnStartText = this.container.querySelector('#batch-btn-start-text');
    this.btnAbort = this.container.querySelector('#batch-btn-abort');
    this.btnNew = this.container.querySelector('#batch-btn-new');
    this.btnReveal = this.container.querySelector('#batch-btn-reveal');
    this.btnDone = this.container.querySelector('#batch-btn-done');
  }

  bindEvents() {
    this.btnClose?.addEventListener('click', () => this.close());
    this.btnCancel?.addEventListener('click', () => this.close());
    this.btnDone?.addEventListener('click', () => this.close());

    // Filter pills
    this.filterPills?.forEach(pill => {
      pill.addEventListener('click', () => {
        this.selectedFilter = pill.dataset.filter || 'all';
        this.filterPills.forEach(p => p.classList.toggle('active', p === pill));
        this.updateCountsAndBadge();
      });
    });

    // Add extra files button
    this.btnAddFiles?.addEventListener('click', async () => {
      const api = window.vunoAPI;
      if (api && typeof api.selectBatchFiles === 'function') {
        const filePaths = await api.selectBatchFiles();
        if (Array.isArray(filePaths) && filePaths.length > 0) {
          for (const fp of filePaths) {
            const name = fp.split(/[\\/]/).pop();
            if (!this.customFiles.some(f => f.path === fp) && !this.galleryFiles.some(f => f.path === fp)) {
              this.customFiles.push({ path: fp, name });
            }
          }
          this.updateCountsAndBadge();
        }
      }
    });

    // Format selection
    this.formatPills?.forEach(pill => {
      pill.addEventListener('click', () => {
        const fmt = pill.dataset.format || 'jpeg';
        this.setFormat(fmt);
      });
    });

    // Quality slider
    this.qualitySlider?.addEventListener('input', (e) => {
      this.quality = parseInt(e.target.value, 10) || 90;
      if (this.qualityVal) this.qualityVal.textContent = `${this.quality}%`;
      this.updateFooterHint();
    });

    // Resize selection
    this.resizeSelect?.addEventListener('change', (e) => {
      this.resizeMode = e.target.value;
      if (this.customEdgeInput) {
        this.customEdgeInput.style.display = this.resizeMode === 'custom-edge' ? 'block' : 'none';
      }
      this.updateFooterHint();
    });

    this.customEdgeInput?.addEventListener('input', (e) => {
      this.customEdge = parseInt(e.target.value, 10) || 1920;
    });

    // Destination options
    this.destSubfolder?.addEventListener('change', () => {
      this.destinationMode = 'subfolder';
      if (this.customDirRow) this.customDirRow.style.display = 'none';
      this.updateFooterHint();
    });

    this.destCustom?.addEventListener('change', () => {
      this.destinationMode = 'custom';
      if (this.customDirRow) this.customDirRow.style.display = 'flex';
      this.updateFooterHint();
    });

    this.btnBrowseDir?.addEventListener('click', async () => {
      const api = window.vunoAPI;
      if (api && typeof api.selectExportFolder === 'function') {
        const chosen = await api.selectExportFolder(this.activeDirectory);
        if (chosen) {
          this.customOutputDir = chosen;
          if (this.dirInput) this.dirInput.value = chosen;
        }
      }
    });

    // Start conversion
    this.btnStart?.addEventListener('click', () => this.executeBatch());

    // Abort conversion
    this.btnAbort?.addEventListener('click', () => {
      if (this.abortController) {
        this.abortController.abort();
      }
    });

    // New conversion
    this.btnNew?.addEventListener('click', () => {
      this.showConfigView();
    });

    // Reveal in explorer
    this.btnReveal?.addEventListener('click', () => {
      const api = window.vunoAPI;
      if (this.lastExportDir && api && typeof api.showItemInFolder === 'function') {
        api.showItemInFolder(this.lastExportDir);
      }
    });

    // Close on backdrop click (only if not actively converting)
    this.backdrop?.addEventListener('click', (e) => {
      if (e.target === this.backdrop && !this.isConverting) {
        this.close();
      }
    });
  }

  setFormat(fmt) {
    this.targetFormat = fmt;
    this.formatPills?.forEach(p => {
      p.classList.toggle('active', p.dataset.format === fmt);
    });

    if (this.qualityBox) {
      this.qualityBox.style.display = fmt === 'png' ? 'none' : 'flex';
    }

    this.updateFooterHint();
  }

  updateFooterHint() {
    if (!this.footerHint) return;
    const fmtText = this.targetFormat.toUpperCase();
    const qText = this.targetFormat === 'png' ? 'Kayıpsız' : `%${this.quality} kalite`;
    const resizeText = this.resizeSelect?.options[this.resizeSelect.selectedIndex]?.text || '';
    this.footerHint.textContent = `Çıktı: ${fmtText} (${qText}) • ${resizeText}`;
  }

  getAllMergedFiles() {
    const map = new Map();
    for (const f of this.galleryFiles) {
      map.set(f.path, f);
    }
    for (const f of this.customFiles) {
      map.set(f.path, f);
    }
    return Array.from(map.values());
  }

  getSelectedFiles() {
    const all = this.getAllMergedFiles();
    return BatchConverterEngine.filterFiles(all, this.selectedFilter);
  }

  updateCountsAndBadge() {
    const all = this.getAllMergedFiles();
    const heic = BatchConverterEngine.filterFiles(all, 'heic');
    const raw = BatchConverterEngine.filterFiles(all, 'raw');
    const standard = BatchConverterEngine.filterFiles(all, 'standard');

    if (this.cntAll) this.cntAll.textContent = all.length;
    if (this.cntHeic) this.cntHeic.textContent = heic.length;
    if (this.cntRaw) this.cntRaw.textContent = raw.length;
    if (this.cntStandard) this.cntStandard.textContent = standard.length;

    const currentSelected = this.getSelectedFiles();
    if (this.totalBadge) {
      this.totalBadge.textContent = `${currentSelected.length} Görsel Seçili`;
    }
    if (this.btnStartText) {
      this.btnStartText.textContent = `Dönüştürmeyi Başlat (${currentSelected.length} Görsel)`;
    }
    if (this.btnStart) {
      this.btnStart.disabled = currentSelected.length === 0;
    }
  }

  showConfigView() {
    if (this.bodyConfig) this.bodyConfig.style.display = 'flex';
    if (this.bodyProgress) this.bodyProgress.style.display = 'none';
    if (this.bodyComplete) this.bodyComplete.style.display = 'none';

    if (this.footerConfig) this.footerConfig.style.display = 'flex';
    if (this.footerProgress) this.footerProgress.style.display = 'none';
    if (this.footerComplete) this.footerComplete.style.display = 'none';

    this.isConverting = false;
    this.clearError();
    this.updateCountsAndBadge();
  }

  showProgressView() {
    if (this.bodyConfig) this.bodyConfig.style.display = 'none';
    if (this.bodyProgress) this.bodyProgress.style.display = 'flex';
    if (this.bodyComplete) this.bodyComplete.style.display = 'none';

    if (this.footerConfig) this.footerConfig.style.display = 'none';
    if (this.footerProgress) this.footerProgress.style.display = 'flex';
    if (this.footerComplete) this.footerComplete.style.display = 'none';

    this.isConverting = true;
  }

  showCompleteView(stats) {
    if (this.bodyConfig) this.bodyConfig.style.display = 'none';
    if (this.bodyProgress) this.bodyProgress.style.display = 'none';
    if (this.bodyComplete) this.bodyComplete.style.display = 'flex';

    if (this.footerConfig) this.footerConfig.style.display = 'none';
    if (this.footerProgress) this.footerProgress.style.display = 'none';
    if (this.footerComplete) this.footerComplete.style.display = 'flex';

    this.isConverting = false;

    if (this.summarySuccess) this.summarySuccess.textContent = `${stats.successCount} görsel`;
    if (this.summaryFailed) this.summaryFailed.textContent = `${stats.failedCount} görsel`;
    if (this.summaryBytes) this.summaryBytes.textContent = `${(stats.totalBytes / (1024 * 1024)).toFixed(1)} MB`;
    if (this.summaryDuration) this.summaryDuration.textContent = `${(stats.totalDurationMs / 1000).toFixed(1)} sn`;

    if (this.completeSubtitle) {
      if (stats.failedCount > 0) {
        this.completeSubtitle.textContent = `${stats.successCount} görsel dönüştürüldü, ${stats.failedCount} görselde hata oluştu.`;
      } else {
        this.completeSubtitle.textContent = `Toplam ${stats.successCount} görsel başarıyla dışa aktarıldı.`;
      }
    }
  }

  showError(msg) {
    if (this.errorBanner) {
      this.errorBanner.textContent = msg;
      this.errorBanner.style.display = 'block';
    }
  }

  clearError() {
    if (this.errorBanner) {
      this.errorBanner.textContent = '';
      this.errorBanner.style.display = 'none';
    }
  }

  /**
   * Open the batch dialog
   * @param {string} currentDir 
   * @param {Array<{ path: string, name?: string }>} [files] 
   */
  open(currentDir, files = []) {
    this.isOpen = true;
    this.activeDirectory = currentDir || '';
    this.galleryFiles = Array.isArray(files) ? [...files] : [];
    this.customFiles = [];
    this.selectedFilter = 'all';

    this.showConfigView();

    if (this.backdrop) {
      this.backdrop.style.display = 'flex';
      requestAnimationFrame(() => this.backdrop.classList.add('show'));
    }
  }

  close() {
    if (this.isConverting) return;
    this.isOpen = false;
    if (this.backdrop) {
      this.backdrop.classList.remove('show');
      setTimeout(() => {
        if (!this.isOpen && this.backdrop) {
          this.backdrop.style.display = 'none';
        }
      }, 150);
    }
  }

  async executeBatch() {
    const selectedFiles = this.getSelectedFiles();
    if (selectedFiles.length === 0) {
      this.showError('Dönüştürülecek en az bir görsel seçmelisiniz.');
      return;
    }

    const api = window.vunoAPI;
    if (!api || typeof api.saveExportedFile !== 'function') {
      this.showError('Sistem dışa aktarma servisi kullanılamıyor.');
      return;
    }

    // Determine target output directory
    let outputDir = '';
    if (this.destinationMode === 'custom') {
      if (!this.customOutputDir) {
        this.showError('Lütfen bir hedef klasör seçin veya varsayılan alt dizin seçeneğini kullanın.');
        return;
      }
      outputDir = this.customOutputDir;
    } else {
      // Subfolder in active directory
      const baseDir = this.activeDirectory || (selectedFiles[0] ? selectedFiles[0].path.split(/[\\/]/).slice(0, -1).join('/') : '');
      if (!baseDir) {
        this.showError('Mevcut klasör yolu tespit edilemedi. Lütfen özel bir klasör seçin.');
        return;
      }
      outputDir = `${baseDir}/Vuno_Exports`;
    }

    this.lastExportDir = outputDir;
    this.clearError();
    this.showProgressView();

    this.abortController = new AbortController();

    try {
      const stats = await BatchConverterEngine.convertBatch({
        items: selectedFiles,
        targetFormat: this.targetFormat,
        quality: this.quality,
        resizeMode: this.resizeMode,
        customEdge: this.customEdge,
        outputDir,
        namingPattern: this.namingPattern,
        loader: this.loader,
        api,
        signal: this.abortController.signal,
        onItemStart: (item, index, total) => {
          const fileName = item.path.split(/[\\/]/).pop();
          if (this.currentFile) {
            this.currentFile.textContent = `[${index + 1} / ${total}] ${fileName} dönüştürülüyor...`;
          }
        },
        onProgress: (prog) => {
          if (this.progressPercent) this.progressPercent.textContent = `${prog.percent}%`;
          if (this.progressFill) this.progressFill.style.width = `${prog.percent}%`;
          if (this.statCount) this.statCount.textContent = `${prog.current} / ${prog.total}`;
          if (this.statBytes) this.statBytes.textContent = `${(prog.totalBytes / (1024 * 1024)).toFixed(1)} MB`;

          const avgMs = Math.round(prog.elapsedMs / prog.current);
          if (this.statSpeed) this.statSpeed.textContent = `${avgMs} ms/dosya`;

          const remSec = Math.max(0, Math.ceil(prog.remainingMs / 1000));
          if (this.statRemaining) this.statRemaining.textContent = remSec > 0 ? `~${remSec} sn` : 'Tamamlanıyor...';
        },
      });

      this.showCompleteView(stats);

      // Trigger callback to refresh gallery if exported into active folder
      if (typeof this.onBatchComplete === 'function') {
        this.onBatchComplete({
          outputDir,
          stats,
        });
      }

    } catch (err) {
      this.showConfigView();
      this.showError(`Toplu dönüştürme hatası: ${err.message}`);
    }
  }
}
