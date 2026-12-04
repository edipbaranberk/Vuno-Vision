/**
 * Vuno Vision - Export & Save As Modal Dialog Component
 * Step 9: Format selection, Quality hint slider, Metadata privacy notice, and Real Stage Progress
 */

import { ExportEngine } from '../core/export-engine.js';
import { t, watchLanguage } from '../core/i18n.js';

export class ExportDialog {
  /**
   * @param {HTMLElement} container 
   * @param {import('../core/viewport.js').CanvasViewport} viewport 
   * @param {function} [onExportSuccess] - Callback when file is successfully saved
   */
  constructor(container, viewport, onExportSuccess) {
    this.container = container;
    this.viewport = viewport;
    this.onExportSuccess = onExportSuccess;

    this.isOpen = false;
    this.isExporting = false;
    this.currentFormat = 'jpeg';
    this.currentQuality = 90;

    this.buildDOM();
    this.bindEvents();
    watchLanguage(this.container);
  }

  buildDOM() {
    this.container.innerHTML = `
      <div class="export-dialog-backdrop" id="export-backdrop" style="display: none;">
        <div class="export-dialog-card" role="dialog" aria-modal="true" aria-labelledby="export-dialog-title">
          <div class="export-dialog-header">
            <h3 class="export-dialog-title" id="export-dialog-title">
              <svg viewBox="0 0 24 24" class="export-icon"><path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67l2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2v9.67z"/></svg>
              <span data-i18n="ex.title">Farklı Kaydet ve Dışa Aktar</span>
            </h3>
            <button class="export-close-btn" id="export-btn-close" data-i18n-title="common.closeEsc" title="Kapat (ESC)">&times;</button>
          </div>

          <div class="export-dialog-body">
            <!-- Format Selector Segmented Control -->
            <div class="export-form-group">
              <label class="export-label">Format</label>
              <div class="export-format-pills" id="export-format-pills">
                <button type="button" class="format-pill active" data-format="jpeg">JPEG</button>
                <button type="button" class="format-pill" data-format="png">PNG</button>
                <button type="button" class="format-pill" data-format="webp">WebP</button>
              </div>
            </div>

            <!-- Quality Slider (JPEG & WebP) -->
            <div class="export-form-group" id="export-quality-group">
              <div class="export-label-row">
                <label class="export-label" for="export-quality-slider" data-i18n="ex.quality">Kalite</label>
                <span class="export-quality-val" id="export-quality-val">90%</span>
              </div>
              <input type="range" class="export-slider" id="export-quality-slider" min="1" max="100" value="90">
              <span class="export-hint" data-i18n="ex.qualityHint">Daha yüksek değer netliği artırır, dosyayı büyütür.</span>
            </div>

            <!-- Resolution & Details Info Box -->
            <div class="export-info-box">
              <div class="export-info-row">
                <span class="info-label" data-i18n="ex.resolution">Çıktı çözünürlüğü</span>
                <span class="info-value" id="export-dims-val">0 × 0 px</span>
              </div>
              <div class="export-info-row">
                <span class="info-label" data-i18n="ex.metadata">Metadata ve EXIF</span>
                <span class="info-badge" data-i18n="ex.metadataValue">Kaldırıldı (konum gizlendi)</span>
              </div>
              <div class="export-info-row">
                <span class="info-label" data-i18n="ex.original">Orijinal dosya</span>
                <span class="info-value safe-text" data-i18n="ex.originalValue">Asla değiştirilmez</span>
              </div>
            </div>

            <!-- Progress Indicator (During Export) -->
            <div class="export-progress-container" id="export-progress" style="display: none;">
              <div class="export-progress-spinner"></div>
              <div class="export-progress-text" id="export-progress-text" data-i18n="common.preparing">Hazırlanıyor...</div>
            </div>

            <!-- Error Banner -->
            <div class="export-error-banner" id="export-error" style="display: none;"></div>
          </div>

          <div class="export-dialog-footer">
            <button type="button" class="export-btn btn-secondary" id="export-btn-cancel" data-i18n="common.cancel">Vazgeç</button>
            <button type="button" class="export-btn btn-primary" id="export-btn-save">
              <svg viewBox="0 0 24 24"><path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zm2 16H5V5h11.17L19 7.83V19zm-7-7c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3zM6 6h9v4H6z"/></svg>
              <span data-i18n="common.saveAs">Farklı Kaydet...</span>
            </button>
          </div>
        </div>
      </div>
    `;

    this.backdrop = this.container.querySelector('#export-backdrop');
    this.btnClose = this.container.querySelector('#export-btn-close');
    this.btnCancel = this.container.querySelector('#export-btn-cancel');
    this.btnSave = this.container.querySelector('#export-btn-save');
    this.formatPills = this.container.querySelectorAll('.format-pill');
    this.qualityGroup = this.container.querySelector('#export-quality-group');
    this.qualitySlider = this.container.querySelector('#export-quality-slider');
    this.qualityVal = this.container.querySelector('#export-quality-val');
    this.dimsVal = this.container.querySelector('#export-dims-val');
    this.progressBox = this.container.querySelector('#export-progress');
    this.progressText = this.container.querySelector('#export-progress-text');
    this.errorBanner = this.container.querySelector('#export-error');
  }

  bindEvents() {
    this.btnClose?.addEventListener('click', () => this.close());
    this.btnCancel?.addEventListener('click', () => this.close());

    // Format selection
    this.formatPills?.forEach((pill) => {
      pill.addEventListener('click', () => {
        if (this.isExporting) return;
        const fmt = pill.dataset.format;
        this.setFormat(fmt);
      });
    });

    // Quality slider change
    this.qualitySlider?.addEventListener('input', (e) => {
      this.currentQuality = parseInt(e.target.value, 10) || 90;
      if (this.qualityVal) this.qualityVal.textContent = `${this.currentQuality}%`;
    });

    // Save action
    this.btnSave?.addEventListener('click', () => this.executeSave());

    // Close on backdrop click
    this.backdrop?.addEventListener('click', (e) => {
      if (e.target === this.backdrop && !this.isExporting) {
        this.close();
      }
    });
  }

  setFormat(format) {
    this.currentFormat = ExportEngine.normalizeFormat(format);

    this.formatPills?.forEach((p) => {
      if (p.dataset.format === this.currentFormat) {
        p.classList.add('active');
      } else {
        p.classList.remove('active');
      }
    });

    // Quality slider visibility
    if (this.currentFormat === 'png') {
      if (this.qualityGroup) this.qualityGroup.style.display = 'none';
    } else {
      if (this.qualityGroup) this.qualityGroup.style.display = 'block';
    }
  }

  updateDimensions() {
    if (!this.viewport || !this.viewport.image) {
      if (this.dimsVal) this.dimsVal.textContent = '0 × 0 px';
      return;
    }
    const dims = this.viewport.getEffectiveDimensions();
    if (this.dimsVal) {
      this.dimsVal.textContent = `${dims.width} × ${dims.height} px`;
    }
  }

  open() {
    if (!this.viewport || !this.viewport.image) return;
    this.isOpen = true;
    this.isExporting = false;
    this.clearError();
    this.hideProgress();
    this.updateDimensions();

    if (this.backdrop) {
      this.backdrop.style.display = 'flex';
      requestAnimationFrame(() => this.backdrop.classList.add('show'));
    }
  }

  close() {
    if (this.isExporting) return; // Prevent closing mid-export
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

  showProgress(text) {
    if (this.progressBox) this.progressBox.style.display = 'flex';
    if (this.progressText) this.progressText.textContent = text;
    if (this.btnSave) this.btnSave.disabled = true;
    if (this.btnCancel) this.btnCancel.disabled = true;
  }

  hideProgress() {
    if (this.progressBox) this.progressBox.style.display = 'none';
    if (this.btnSave) this.btnSave.disabled = false;
    if (this.btnCancel) this.btnCancel.disabled = false;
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

  async executeSave() {
    const api = window.vunoAPI;
    const currentImg = this.viewport.image;
    if (!currentImg || !currentImg.bitmap) {
      this.showError(t('ex.noImage'));
      return;
    }

    this.clearError();

    // 1. Suggest filename
    const originalPath = currentImg.path || '';
    const suggested = ExportEngine.suggestFileName(originalPath, this.currentFormat);

    // 2. Open native Save Dialog
    let dialogResult = null;
    try {
      if (api && typeof api.showSaveDialog === 'function') {
        dialogResult = await api.showSaveDialog({
          defaultPath: suggested,
          format: this.currentFormat,
        });
      } else {
        throw new Error('Electron save dialog API kullanılamıyor.');
      }
    } catch (err) {
      this.showError(t('ex.dialogFailed', { message: err.message }));
      return;
    }

    if (!dialogResult || dialogResult.canceled || !dialogResult.filePath) {
      // User canceled dialog safely
      return;
    }

    const targetFilePath = dialogResult.filePath;
    this.isExporting = true;
    this.showProgress(t('common.preparing'));

    try {
      // 3. Render offscreen and encode to buffer
      const exportResult = await ExportEngine.exportToBuffer(
        currentImg.bitmap,
        this.viewport.editState,
        {
          format: this.currentFormat,
          quality: this.currentQuality,
          onProgress: (stage, detail) => {
            if (stage === 'preparing') this.showProgress(t('ex.prepare'));
            else if (stage === 'rendering') this.showProgress(t('ex.render'));
            else if (stage === 'encoding') this.showProgress(t('ex.encode', { format: detail || '' }));
            else this.showProgress(detail || t('common.preparing'));
          },
        }
      );

      this.showProgress(t('common.savingDisk'));

      // 4. Send buffer across secure IPC to Main process
      const saveResponse = await api.saveExportedFile({
        filePath: targetFilePath,
        originalPath,
        buffer: exportResult.arrayBuffer,
        format: this.currentFormat,
      });

      if (!saveResponse.success) {
        throw new Error(saveResponse.error || 'Dosya kaydedilemedi.');
      }

      this.hideProgress();
      this.isExporting = false;
      this.close();

      // Trigger success callback
      if (typeof this.onExportSuccess === 'function') {
        this.onExportSuccess({
          savedPath: saveResponse.savedPath,
          size: saveResponse.size,
          width: exportResult.width,
          height: exportResult.height,
          format: this.currentFormat,
          renderMs: exportResult.renderMs,
          encodeMs: exportResult.encodeMs,
        });
      }
    } catch (err) {
      this.isExporting = false;
      this.hideProgress();
      this.showError(err.message || t('ex.failed'));
    }
  }
}
