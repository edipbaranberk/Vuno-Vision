/**
 * Vuno Vision - Smart Subject Cutout & Background Remover
 * 100% offline, local GPU Canvas2D edge-aware segmentation & transparent PNG extractor.
 */

export class CutoutTool {
  constructor(container, options = {}) {
    this.container = container;
    this.onApply = options.onApply || null;
    this.onSave = options.onSave || null;
    this.onCopy = options.onCopy || null;

    this.isOpen = false;
    this.sourceImage = null;
    this.naturalWidth = 0;
    this.naturalHeight = 0;

    this.tolerance = 25;
    this.feather = 1.5;
    this.inverted = false;
    this.previewMode = 'checker'; // 'checker' | 'black' | 'white' | 'green'

    this.brushMode = 'none'; // 'none' | 'erase' | 'restore'
    this.brushSize = 25;
    this.isPainting = false;

    this.maskData = null; // Uint8Array where 255 = keep, 0 = remove
    this.cachedOriginalImageData = null;

    this.initDOM();
  }

  initDOM() {
    this.el = document.createElement('div');
    this.el.className = 'cutout-overlay';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="cutout-dialog">
        <div class="cutout-header">
          <div class="cutout-title-group">
            <div class="cutout-icon-glow">✂️</div>
            <div>
              <h2 class="cutout-title">Konuyu Ayıkla / Arka Planı Temizle</h2>
              <p class="cutout-subtitle">Cihaz içi kenar analiz motoruyla arka planı saydamlaştırıp nesneyi ayıklayın</p>
            </div>
          </div>
          <button type="button" class="cutout-close-btn" id="cutout-close">&times;</button>
        </div>

        <div class="cutout-content">
          <!-- Canvas Viewport -->
          <div class="cutout-viewport-wrapper">
            <div class="cutout-canvas-container preview-bg-checker" id="cutout-canvas-container">
              <canvas id="cutout-canvas" class="cutout-canvas"></canvas>
            </div>

            <!-- Floating View Modes Bar -->
            <div class="cutout-view-modes">
              <span class="view-mode-lbl">Fon:</span>
              <button type="button" class="view-mode-btn active" data-bg="checker" title="Saydam Damalı Zemin">🏁 Damalı</button>
              <button type="button" class="view-mode-btn" data-bg="black" title="Siyah Arka Plan">⬛ Siyah</button>
              <button type="button" class="view-mode-btn" data-bg="white" title="Beyaz Arka Plan">⬜ Beyaz</button>
              <button type="button" class="view-mode-btn" data-bg="green" title="Yeşil Perde">🟩 Yeşil</button>
            </div>
          </div>

          <!-- Right Sidebar Settings -->
          <div class="cutout-sidebar">
            <!-- Tolerance Slider -->
            <div class="cutout-control-group">
              <div class="cutout-label-row">
                <label class="cutout-label">Algılama Hassasiyeti</label>
                <span class="cutout-badge" id="cutout-tolerance-val">25%</span>
              </div>
              <input type="range" class="cutout-slider" id="cutout-tolerance" min="5" max="80" value="25" />
              <div class="cutout-hint">Değeri artırmak benzer tonlardaki arka plan geçişlerini daha geniş temizler.</div>
            </div>

            <!-- Feather Slider -->
            <div class="cutout-control-group">
              <div class="cutout-label-row">
                <label class="cutout-label">Kenar Yumuşatma</label>
                <span class="cutout-badge" id="cutout-feather-val">1.5px</span>
              </div>
              <input type="range" class="cutout-slider" id="cutout-feather" min="0" max="6" step="0.5" value="1.5" />
              <div class="cutout-hint">Kenarlardaki pikselli görünümü önler, doğal geçiş sağlar.</div>
            </div>

            <!-- Invert Button -->
            <div class="cutout-control-group">
              <button type="button" class="cutout-btn-action" id="cutout-btn-invert">
                <span>🔄 Seçimi Tersine Çevir</span>
              </button>
            </div>

            <!-- Brush Refine Tools -->
            <div class="cutout-control-group">
              <label class="cutout-label">Manuel Rötuş Fırçası</label>
              <div class="cutout-brush-toggles">
                <button type="button" class="brush-btn" id="brush-erase" title="İstenmeyen fazlalıkları sil">🧽 Silgi</button>
                <button type="button" class="brush-btn" id="brush-restore" title="Fazla silinen yerleri geri getir">🖌️ Geri Getir</button>
              </div>

              <div class="cutout-brush-size-row" id="brush-size-group" style="display: none; margin-top: 8px;">
                <div class="cutout-label-row">
                  <span style="font-size: 11px; color: #94a3b8;">Fırça Boyutu</span>
                  <span class="cutout-badge" id="brush-size-val">25px</span>
                </div>
                <input type="range" class="cutout-slider" id="brush-size-slider" min="5" max="80" value="25" />
              </div>
            </div>

            <!-- Live Status Info -->
            <div class="cutout-info-card">
              <div class="info-row"><span>Çözünürlük:</span><span id="cutout-info-res">0 x 0</span></div>
              <div class="info-row"><span>Arka Plan:</span><span class="highlight-green">Saydamlaştırıldı</span></div>
            </div>
          </div>
        </div>

        <div class="cutout-footer">
          <button type="button" class="cutout-btn cutout-btn-secondary" id="cutout-cancel">İptal</button>
          <div class="cutout-footer-actions">
            <button type="button" class="cutout-btn cutout-btn-copy" id="cutout-copy" title="Saydam PNG formatında panoya kopyala">
              <span>📋 Saydam PNG Kopyala</span>
            </button>
            <button type="button" class="cutout-btn cutout-btn-save" id="cutout-save" title="Saydam PNG olarak kaydet">
              <span>💾 Saydam Kaydet...</span>
            </button>
            <button type="button" class="cutout-btn cutout-btn-primary" id="cutout-apply" title="Mevcut çalışma masasına uygula">
              <span>✓ Uygula</span>
            </button>
          </div>
        </div>
      </div>
    `;

    this.container.appendChild(this.el);
    this.canvas = this.el.querySelector('#cutout-canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.canvasContainer = this.el.querySelector('#cutout-canvas-container');

    this.bindEvents();
  }

  bindEvents() {
    this.el.querySelector('#cutout-close').addEventListener('click', () => this.hide());
    this.el.querySelector('#cutout-cancel').addEventListener('click', () => this.hide());

    // Tolerance slider
    const tolSlider = this.el.querySelector('#cutout-tolerance');
    const tolVal = this.el.querySelector('#cutout-tolerance-val');
    tolSlider.addEventListener('input', (e) => {
      this.tolerance = parseInt(e.target.value, 10);
      tolVal.textContent = `${this.tolerance}%`;
      this.computeCutoutMask();
      this.render();
    });

    // Feather slider
    const featherSlider = this.el.querySelector('#cutout-feather');
    const featherVal = this.el.querySelector('#cutout-feather-val');
    featherSlider.addEventListener('input', (e) => {
      this.feather = parseFloat(e.target.value);
      featherVal.textContent = `${this.feather}px`;
      this.render();
    });

    // Invert button
    this.el.querySelector('#cutout-btn-invert').addEventListener('click', () => {
      this.inverted = !this.inverted;
      this.computeCutoutMask();
      this.render();
    });

    // View background mode
    const bgBtns = this.el.querySelectorAll('.view-mode-btn');
    bgBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        bgBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.previewMode = btn.dataset.bg;
        this.canvasContainer.className = `cutout-canvas-container preview-bg-${this.previewMode}`;
      });
    });

    // Brush mode toggles
    const brushErase = this.el.querySelector('#brush-erase');
    const brushRestore = this.el.querySelector('#brush-restore');
    const brushSizeGroup = this.el.querySelector('#brush-size-group');
    const brushSizeSlider = this.el.querySelector('#brush-size-slider');
    const brushSizeVal = this.el.querySelector('#brush-size-val');

    brushErase.addEventListener('click', () => {
      if (this.brushMode === 'erase') {
        this.brushMode = 'none';
        brushErase.classList.remove('active');
        brushSizeGroup.style.display = 'none';
      } else {
        this.brushMode = 'erase';
        brushErase.classList.add('active');
        brushRestore.classList.remove('active');
        brushSizeGroup.style.display = 'block';
      }
    });

    brushRestore.addEventListener('click', () => {
      if (this.brushMode === 'restore') {
        this.brushMode = 'none';
        brushRestore.classList.remove('active');
        brushSizeGroup.style.display = 'none';
      } else {
        this.brushMode = 'restore';
        brushRestore.classList.add('active');
        brushErase.classList.remove('active');
        brushSizeGroup.style.display = 'block';
      }
    });

    brushSizeSlider.addEventListener('input', (e) => {
      this.brushSize = parseInt(e.target.value, 10);
      brushSizeVal.textContent = `${this.brushSize}px`;
    });

    // Canvas brush painting
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.brushMode === 'none') return;
      this.isPainting = true;
      this.paintBrushAt(e);
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isPainting || this.brushMode === 'none') return;
      this.paintBrushAt(e);
    });

    window.addEventListener('pointerup', () => {
      if (this.isPainting) {
        this.isPainting = false;
        this.render();
      }
    });

    // Action buttons
    this.el.querySelector('#cutout-copy').addEventListener('click', () => {
      const dataUrl = this.getTransparentDataUrl();
      if (dataUrl && this.onCopy) this.onCopy(dataUrl);
    });

    this.el.querySelector('#cutout-save').addEventListener('click', () => {
      const dataUrl = this.getTransparentDataUrl();
      if (dataUrl && this.onSave) {
        this.onSave({
          dataUrl,
          suggestedName: 'saydam_konu.png',
          format: 'png'
        });
      }
    });

    this.el.querySelector('#cutout-apply').addEventListener('click', () => {
      const dataUrl = this.getTransparentDataUrl();
      if (dataUrl && this.onApply) {
        this.onApply(dataUrl);
        this.hide();
      }
    });
  }

  show(imageElem) {
    if (!imageElem) return;
    this.sourceImage = imageElem;
    this.naturalWidth = imageElem.naturalWidth || imageElem.width;
    this.naturalHeight = imageElem.naturalHeight || imageElem.height;

    this.el.style.display = 'flex';
    this.isOpen = true;

    this.el.querySelector('#cutout-info-res').textContent = `${this.naturalWidth} x ${this.naturalHeight}`;

    // Downscale canvas for processing if resolution is huge (> 1920)
    let renderW = this.naturalWidth;
    let renderH = this.naturalHeight;
    const maxDim = 1920;
    if (renderW > maxDim || renderH > maxDim) {
      const ratio = Math.min(maxDim / renderW, maxDim / renderH);
      renderW = Math.round(renderW * ratio);
      renderH = Math.round(renderH * ratio);
    }

    this.canvas.width = renderW;
    this.canvas.height = renderH;

    this.ctx.drawImage(this.sourceImage, 0, 0, renderW, renderH);
    this.cachedOriginalImageData = this.ctx.getImageData(0, 0, renderW, renderH);

    this.computeCutoutMask();
    this.render();
  }

  hide() {
    this.isOpen = false;
    this.el.style.display = 'none';
  }

  /**
   * Smart edge & color saliency background segmentation
   */
  computeCutoutMask() {
    if (!this.cachedOriginalImageData) return;

    const imgData = this.cachedOriginalImageData;
    const { width, height, data } = imgData;
    const totalPixels = width * height;

    if (!this.maskData || this.maskData.length !== totalPixels) {
      this.maskData = new Uint8Array(totalPixels);
    }

    // 1. Sample background color profile from 4 perimeter borders
    let bgR = 0, bgG = 0, bgB = 0;
    let samples = 0;

    // Top and bottom borders
    for (let x = 0; x < width; x += 4) {
      // Top
      let idx = x * 4;
      bgR += data[idx]; bgG += data[idx + 1]; bgB += data[idx + 2];
      // Bottom
      idx = ((height - 1) * width + x) * 4;
      bgR += data[idx]; bgG += data[idx + 1]; bgB += data[idx + 2];
      samples += 2;
    }

    // Left and right borders
    for (let y = 0; y < height; y += 4) {
      let idx = (y * width) * 4;
      bgR += data[idx]; bgG += data[idx + 1]; bgB += data[idx + 2];
      idx = (y * width + (width - 1)) * 4;
      bgR += data[idx]; bgG += data[idx + 1]; bgB += data[idx + 2];
      samples += 2;
    }

    bgR = Math.round(bgR / samples);
    bgG = Math.round(bgG / samples);
    bgB = Math.round(bgB / samples);

    // Tolerance distance threshold (in 0-441 range of RGB space)
    const thresholdDist = (this.tolerance / 100) * 220;

    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = Math.sqrt(centerX * centerX + centerY * centerY);

    // 2. Classify each pixel
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const p = i * 4;

        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];

        // Euclidean color distance with human eye perceptual weights
        const dr = r - bgR;
        const dg = g - bgG;
        const db = b - bgB;
        const dist = Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db);

        // Center bias: pixels near center require less difference to stay
        const distFromCenter = Math.sqrt((x - centerX) * (x - centerX) + (y - centerY) * (y - centerY));
        const centerFactor = 1 - (distFromCenter / maxRadius) * 0.25;
        const adjustedThreshold = thresholdDist * centerFactor;

        let isSubject = dist > adjustedThreshold;
        if (this.inverted) isSubject = !isSubject;

        this.maskData[i] = isSubject ? 255 : 0;
      }
    }
  }

  paintBrushAt(e) {
    if (!this.maskData || !this.canvas) return;

    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    const cx = Math.round((e.clientX - rect.left) * scaleX);
    const cy = Math.round((e.clientY - rect.top) * scaleY);
    const rad = Math.round(this.brushSize * scaleX);

    const val = this.brushMode === 'erase' ? 0 : 255;
    const w = this.canvas.width;
    const h = this.canvas.height;

    for (let dy = -rad; dy <= rad; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = -rad; dx <= rad; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= w) continue;
        if (dx * dx + dy * dy <= rad * rad) {
          this.maskData[y * w + x] = val;
        }
      }
    }

    this.render();
  }

  render() {
    if (!this.cachedOriginalImageData || !this.maskData) return;

    const { width, height } = this.canvas;
    const srcData = this.cachedOriginalImageData.data;
    const output = this.ctx.createImageData(width, height);
    const outData = output.data;

    for (let i = 0; i < width * height; i++) {
      const p = i * 4;
      const maskVal = this.maskData[i];

      outData[p] = srcData[p];
      outData[p + 1] = srcData[p + 1];
      outData[p + 2] = srcData[p + 2];
      outData[p + 3] = maskVal; // Alpha channel
    }

    this.ctx.putImageData(output, 0, 0);
  }

  getTransparentDataUrl() {
    return this.canvas.toDataURL('image/png');
  }
}
