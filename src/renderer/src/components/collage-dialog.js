/**
 * Vuno Vision — Side-by-Side Collage & Multi-Page PDF Merger
 * Pure client-side canvas collage + zero-dependency PDF 1.4 JPEG-stream builder.
 */

import { t, watchLanguage } from '../core/i18n.js';

function buildPdfFromJpegs(pages) {
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const offsets = [0];

  const pushStr = (s) => {
    const b = enc.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (b) => {
    chunks.push(b);
    offset += b.length;
  };

  pushStr('%PDF-1.4\n');

  const pageObjIds = [];
  let nextId = 3; // 1 = Catalog, 2 = Pages

  const pageEntries = pages.map((pg) => {
    const imgId = nextId++;
    const contentId = nextId++;
    const pageId = nextId++;
    pageObjIds.push(pageId);
    return { ...pg, imgId, contentId, pageId };
  });

  // Obj 1: Catalog
  offsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets[2] = offset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageEntries.length} >>\nendobj\n`);

  for (const entry of pageEntries) {
    // Fit page in points (72 dpi, max width 595 A4-ish or scaled proportionally)
    const ptW = Math.round(Math.min(842, entry.width * 0.75));
    const ptH = Math.round((ptW / entry.width) * entry.height);

    // Image XObject
    offsets[entry.imgId] = offset;
    pushStr(
      `${entry.imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${entry.width} /Height ${entry.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${entry.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(entry.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // Content Stream
    const streamStr = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets[entry.contentId] = offset;
    pushStr(`${entry.contentId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);

    // Page Object
    offsets[entry.pageId] = offset;
    pushStr(
      `${entry.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${entry.imgId} 0 R >> >> /Contents ${entry.contentId} 0 R >>\nendobj\n`
    );
  }

  const xrefOffset = offset;
  pushStr(`xref\n0 ${nextId}\n0000000000 65535 f \n`);
  for (let id = 1; id < nextId; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export class CollageDialog {
  constructor(api, loader, onToast) {
    this.api = api;
    this.loader = loader;
    this.onToast = onToast;
    this.el = null;
    this.items = []; // { path, name, bitmap, width, height }
    this.layout = 'horizontal';
    this.lastCanvas = null;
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
            <div class="ai-preview-title" data-i18n="col.title">Kolaj & PDF Birleştirici</div>
            <div class="ai-preview-sub" data-i18n="col.sub">Görselleri yan yana / alt alta birleştirin veya tek PDF dosyası oluşturun</div>
          </div>
          <button type="button" class="ai-preview-close" id="col-close">✕</button>
        </div>

        <div class="col-toolbar">
          <button type="button" class="win-btn win-btn-secondary" id="col-add-files" data-i18n="col.add">+ Görsel Ekle</button>
          <div class="col-layout-group">
            <button type="button" class="win-btn win-btn-secondary active" data-layout="horizontal" data-i18n="col.horiz">Yan Yana</button>
            <button type="button" class="win-btn win-btn-secondary" data-layout="vertical" data-i18n="col.vert">Alt Alta</button>
            <button type="button" class="win-btn win-btn-secondary" data-layout="grid" data-i18n="col.grid">2×2 Izgara</button>
          </div>
          <span class="col-count" id="col-count">0</span>
        </div>

        <div class="col-preview-wrap">
          <canvas id="col-canvas"></canvas>
        </div>

        <div class="ai-preview-footer">
          <button type="button" class="win-btn win-btn-secondary" id="col-cancel" data-i18n="aip.close">Kapat</button>
          <div class="ai-preview-actions">
            <button type="button" class="win-btn win-btn-secondary" id="col-save-pdf" data-i18n="col.savePdf">PDF Olarak Kaydet</button>
            <button type="button" class="win-btn win-btn-primary" id="col-save-png" data-i18n="col.savePng">Kolajı Kaydet (PNG)</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.el = wrap;
    watchLanguage(wrap, () => this._renderCollage());
    this.canvas = wrap.querySelector('#col-canvas');
    this.countEl = wrap.querySelector('#col-count');

    wrap.querySelector('#col-close').addEventListener('click', () => this.close());
    wrap.querySelector('#col-cancel').addEventListener('click', () => this.close());
    wrap.querySelector('#col-add-files').addEventListener('click', () => this._pickFiles());
    wrap.querySelector('#col-save-png').addEventListener('click', () => this._savePng());
    wrap.querySelector('#col-save-pdf').addEventListener('click', () => this._savePdf());

    wrap.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wrap.querySelectorAll('[data-layout]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.layout = btn.dataset.layout;
        this._renderCollage();
      });
    });
  }

  async open(initialPaths = []) {
    this._ensureDom();
    this.items = [];
    this.el.style.display = 'flex';
    if (initialPaths.length > 0) {
      await this._loadPaths(initialPaths);
    } else {
      await this._pickFiles();
    }
  }

  async _pickFiles() {
    if (!this.api?.selectBatchFiles) return;
    const files = await this.api.selectBatchFiles();
    if (Array.isArray(files) && files.length > 0) {
      await this._loadPaths(files);
    }
  }

  async _loadPaths(paths) {
    for (const p of paths) {
      if (this.items.some((it) => it.path === p)) continue;
      try {
        const data = await this.loader.load(p);
        if (data?.bitmap && !data.isVideo) {
          this.items.push({
            path: p,
            name: p.split(/[\\/]/).pop(),
            bitmap: data.bitmap,
            width: data.width,
            height: data.height,
          });
        }
      } catch {}
    }
    this.countEl.textContent = t('col.count', { n: this.items.length });
    this._renderCollage();
  }

  _renderCollage() {
    if (this.countEl) this.countEl.textContent = t('col.count', { n: this.items.length });
    const ctx = this.canvas.getContext('2d');
    if (this.items.length === 0) {
      this.canvas.width = 480;
      this.canvas.height = 240;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 480, 240);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t('col.emptyHint'), 240, 125);
      return;
    }

    const gap = 16;
    const items = this.items;
    let outW = 0, outH = 0;

    if (this.layout === 'horizontal') {
      const targetH = Math.min(1200, Math.max(...items.map((i) => i.height)));
      const widths = items.map((i) => Math.round((i.width / i.height) * targetH));
      outW = widths.reduce((a, b) => a + b, 0) + gap * (items.length + 1);
      outH = targetH + gap * 2;
      this.canvas.width = outW;
      this.canvas.height = outH;
      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, outW, outH);
      let x = gap;
      items.forEach((it, idx) => {
        ctx.drawImage(it.bitmap, x, gap, widths[idx], targetH);
        x += widths[idx] + gap;
      });
    } else if (this.layout === 'vertical') {
      const targetW = Math.min(1400, Math.max(...items.map((i) => i.width)));
      const heights = items.map((i) => Math.round((i.height / i.width) * targetW));
      outW = targetW + gap * 2;
      outH = heights.reduce((a, b) => a + b, 0) + gap * (items.length + 1);
      this.canvas.width = outW;
      this.canvas.height = outH;
      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, outW, outH);
      let y = gap;
      items.forEach((it, idx) => {
        ctx.drawImage(it.bitmap, gap, y, targetW, heights[idx]);
        y += heights[idx] + gap;
      });
    } else {
      const cols = Math.ceil(Math.sqrt(items.length));
      const rows = Math.ceil(items.length / cols);
      const cellW = 720;
      const cellH = 720;
      outW = cols * cellW + gap * (cols + 1);
      outH = rows * cellH + gap * (rows + 1);
      this.canvas.width = outW;
      this.canvas.height = outH;
      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, outW, outH);
      items.forEach((it, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const bx = gap + c * (cellW + gap);
        const by = gap + r * (cellH + gap);
        const scale = Math.min(cellW / it.width, cellH / it.height);
        const dw = Math.round(it.width * scale);
        const dh = Math.round(it.height * scale);
        ctx.drawImage(it.bitmap, bx + (cellW - dw) / 2, by + (cellH - dh) / 2, dw, dh);
      });
    }
  }

  async _savePng() {
    if (this.items.length === 0) return;
    const blob = await new Promise((r) => this.canvas.toBlob(r, 'image/png'));
    const reader = new FileReader();
    const dataUrl = await new Promise((res, rej) => {
      reader.onloadend = () => res(String(reader.result));
      reader.onerror = rej;
      reader.readAsDataURL(blob);
    });
    const base64Data = dataUrl.split(',')[1];
    const saveRes = await this.api.showSaveDialog({
      title: 'Kolajı Kaydet (PNG)',
      defaultPath: 'vuno_kolaj.png',
      format: 'png',
      filters: [{ name: 'PNG Görseli', extensions: ['png'] }],
    });
    if (!saveRes.canceled && saveRes.filePath) {
      const writeRes = await this.api.saveExportedFile({ filePath: saveRes.filePath, base64Data, format: 'png' });
      if (writeRes?.success) {
        this.onToast?.(t('col.savedPng'));
        this.close();
      }
    }
  }

  async _savePdf() {
    if (this.items.length === 0) return;
    const pages = [];
    for (const it of this.items) {
      const c = document.createElement('canvas');
      const maxDim = 2000;
      const scale = Math.min(1, maxDim / Math.max(it.width, it.height));
      c.width = Math.round(it.width * scale);
      c.height = Math.round(it.height * scale);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(it.bitmap, 0, 0, c.width, c.height);
      const jpegBlob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
      const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
      pages.push({ width: c.width, height: c.height, jpegBytes });
    }
    const pdfBytes = buildPdfFromJpegs(pages);
    const saveRes = await this.api.showSaveDialog({
      title: 'PDF Olarak Kaydet',
      defaultPath: 'vuno_belge.pdf',
      format: 'pdf',
      filters: [{ name: 'PDF Belgesi (*.pdf)', extensions: ['pdf'] }],
    });
    if (!saveRes.canceled && saveRes.filePath) {
      const writeRes = await this.api.saveExportedFile({
        filePath: saveRes.filePath,
        buffer: pdfBytes,
        format: 'pdf',
      });
      if (writeRes?.success) {
        this.onToast?.(t('col.savedPdf', { n: pages.length }));
        this.close();
      }
    }
  }

  close() {
    if (this.el) this.el.style.display = 'none';
  }
}
