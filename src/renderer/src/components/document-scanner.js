/**
 * Vuno Vision — Document & Receipt Perspective Scanner
 * Lets the user drag 4 corners of a tilted document/receipt and unwarps it
 * via 3x3 homography into a clean flat scan (Color or Crisp B&W).
 */

import { watchLanguage } from '../core/i18n.js';

function solveLinear8(A, b) {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col] || 1e-12;
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

function computeHomography(dstPts, srcPts) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = dstPts[i];
    const [u, v] = srcPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solveLinear8(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export class DocumentScannerDialog {
  constructor() {
    this.el = null;
    this.points = [];
    this.bitmap = null;
    this.onComplete = null;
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
            <div class="ai-preview-title" data-i18n="doc.title">Belge & Fiş Tarayıcı (Perspektif Düzeltme)</div>
            <div class="ai-preview-sub" data-i18n="doc.sub">4 köşeyi belgenin köşelerine sürükleyin ve tarama modunu seçin</div>
          </div>
          <button type="button" class="ai-preview-close" id="doc-close">✕</button>
        </div>
        <div class="doc-scan-stage-wrap">
          <div class="doc-scan-stage" id="doc-stage">
            <canvas id="doc-canvas"></canvas>
          </div>
        </div>
        <div class="ai-preview-footer">
          <div class="ai-preview-actions">
            <button type="button" class="win-btn win-btn-secondary" id="doc-cancel" data-i18n="doc.cancel">İptal</button>
            <label class="doc-bw-toggle">
              <input type="checkbox" id="doc-bw-mode" />
              <span data-i18n="doc.bw">Net Siyah-Beyaz Tarama</span>
            </label>
          </div>
          <button type="button" class="win-btn win-btn-primary" id="doc-apply" data-i18n="doc.apply">Belgeyi Düzelt</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    watchLanguage(wrap);
    this.canvas = wrap.querySelector('#doc-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.bwCheckbox = wrap.querySelector('#doc-bw-mode');

    wrap.querySelector('#doc-close').addEventListener('click', () => this.close());
    wrap.querySelector('#doc-cancel').addEventListener('click', () => this.close());
    wrap.querySelector('#doc-apply').addEventListener('click', () => this._apply());

    let dragIdx = -1;
    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
      };
    };

    this.canvas.addEventListener('mousedown', (e) => {
      const p = getPos(e);
      let best = -1;
      let bestDist = 0.06;
      this.points.forEach((pt, idx) => {
        const d = Math.hypot(pt.x - p.x, pt.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          best = idx;
        }
      });
      dragIdx = best;
    });

    window.addEventListener('mousemove', (e) => {
      if (dragIdx < 0) return;
      this.points[dragIdx] = getPos(e);
      this._drawOverlay();
    });

    window.addEventListener('mouseup', () => {
      dragIdx = -1;
    });
  }

  open(bitmap, width, height, onComplete) {
    this._ensureDom();
    this.bitmap = bitmap;
    this.imgW = width;
    this.imgH = height;
    this.onComplete = onComplete;

    const maxPreviewW = 760;
    const maxPreviewH = Math.round(window.innerHeight * 0.56);
    const scale = Math.min(maxPreviewW / width, maxPreviewH / height, 1);
    this.canvas.width = Math.max(240, Math.round(width * scale));
    this.canvas.height = Math.max(180, Math.round(height * scale));

    this.points = [
      { x: 0.08, y: 0.08 },
      { x: 0.92, y: 0.08 },
      { x: 0.92, y: 0.92 },
      { x: 0.08, y: 0.92 },
    ];
    this.el.style.display = 'flex';
    this._drawOverlay();
  }

  _drawOverlay() {
    if (!this.bitmap) return;
    const { width: cw, height: ch } = this.canvas;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(this.bitmap, 0, 0, cw, ch);

    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    this.points.forEach((pt, idx) => {
      const px = pt.x * cw;
      const py = pt.y * ch;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (const pt of this.points) {
      ctx.beginPath();
      ctx.arc(pt.x * cw, pt.y * ch, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    ctx.restore();
  }

  async _apply() {
    if (!this.bitmap) return;
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = this.imgW;
    srcCanvas.height = this.imgH;
    const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    sCtx.drawImage(this.bitmap, 0, 0, this.imgW, this.imgH);
    const srcData = sCtx.getImageData(0, 0, this.imgW, this.imgH).data;

    const srcPts = this.points.map((p) => [p.x * this.imgW, p.y * this.imgH]);
    const topW = Math.hypot(srcPts[1][0] - srcPts[0][0], srcPts[1][1] - srcPts[0][1]);
    const botW = Math.hypot(srcPts[2][0] - srcPts[3][0], srcPts[2][1] - srcPts[3][1]);
    const leftH = Math.hypot(srcPts[3][0] - srcPts[0][0], srcPts[3][1] - srcPts[0][1]);
    const rightH = Math.hypot(srcPts[2][0] - srcPts[1][0], srcPts[2][1] - srcPts[1][1]);

    let outW = Math.max(100, Math.round((topW + botW) * 0.5));
    let outH = Math.max(100, Math.round((leftH + rightH) * 0.5));
    const maxDim = 2400;
    if (outW > maxDim || outH > maxDim) {
      const r = Math.min(maxDim / outW, maxDim / outH);
      outW = Math.round(outW * r);
      outH = Math.round(outH * r);
    }

    const dstPts = [[0, 0], [outW, 0], [outW, outH], [0, outH]];
    const H = computeHomography(dstPts, srcPts);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const oCtx = outCanvas.getContext('2d');
    const outImg = oCtx.createImageData(outW, outH);
    const dst = outImg.data;
    const bw = Boolean(this.bwCheckbox?.checked);

    for (let y = 0; y < outH; y++) {
      for (let x = 0; x < outW; x++) {
        const denom = H[6] * x + H[7] * y + H[8];
        const sx = (H[0] * x + H[1] * y + H[2]) / denom;
        const sy = (H[3] * x + H[4] * y + H[5]) / denom;
        const x0 = Math.floor(sx), y0 = Math.floor(sy);
        const dIdx = (y * outW + x) * 4;
        if (x0 < 0 || y0 < 0 || x0 >= this.imgW - 1 || y0 >= this.imgH - 1) {
          dst[dIdx] = dst[dIdx + 1] = dst[dIdx + 2] = 255;
          dst[dIdx + 3] = 255;
          continue;
        }
        const fx = sx - x0, fy = sy - y0;
        const i00 = (y0 * this.imgW + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + this.imgW * 4;
        const i11 = i01 + 4;

        for (let c = 0; c < 3; c++) {
          const v =
            srcData[i00 + c] * (1 - fx) * (1 - fy) +
            srcData[i10 + c] * fx * (1 - fy) +
            srcData[i01 + c] * (1 - fx) * fy +
            srcData[i11 + c] * fx * fy;
          dst[dIdx + c] = v;
        }
        if (bw) {
          const lum = 0.299 * dst[dIdx] + 0.587 * dst[dIdx + 1] + 0.114 * dst[dIdx + 2];
          // High-contrast scan curve: clean white paper, dark crisp ink
          const clean = Math.max(0, Math.min(255, Math.round((lum - 115) * 2.4 + 145)));
          dst[dIdx] = dst[dIdx + 1] = dst[dIdx + 2] = clean;
        }
        dst[dIdx + 3] = 255;
      }
    }

    oCtx.putImageData(outImg, 0, 0);
    const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
    this.close();
    if (blob && this.onComplete) {
      await this.onComplete(blob, outW, outH);
    }
  }

  close() {
    if (this.el) this.el.style.display = 'none';
  }
}
