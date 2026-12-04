/**
 * Vuno Vision - Quick Annotate Overlay
 * Draw arrows, boxes, step badges (1, 2, 3), highlights, and privacy blurs
 * directly over the active image and copy/save in 1 click.
 */

import { t, watchLanguage } from '../core/i18n.js';

export class QuickAnnotate {
  constructor(container, viewport, api, callbacks = {}) {
    this.container = container;
    this.viewport = viewport;
    this.api = api;
    this.onToast = callbacks.onToast || null;
    this.onSaveDataUrl = callbacks.onSaveDataUrl || null;

    this.isOpen = false;
    this.tool = 'arrow'; // 'arrow' | 'rect' | 'step' | 'highlight' | 'blur'
    this.color = '#ef4444';
    this.actions = [];
    this.stepCounter = 1;
    this.isDrawing = false;
    this.currentAction = null;

    this.renderDom();
    this.bindEvents();
    watchLanguage(this.container);
  }

  renderDom() {
    this.container.className = 'quick-annotate-overlay';
    this.container.style.display = 'none';

    this.container.innerHTML = `
      <canvas class="annotate-canvas" id="annotate-canvas"></canvas>
      <div class="annotate-toolbar" id="annotate-toolbar">
        <div class="annotate-tools">
          <button type="button" class="annotate-btn active" data-tool="arrow" data-i18n-title="ann.arrow" title="Ok">
            <svg viewBox="0 0 24 24"><line x1="5" y1="19" x2="19" y2="5"/><polyline points="10 5 19 5 19 14"/></svg>
          </button>
          <button type="button" class="annotate-btn" data-tool="rect" data-i18n-title="ann.rect" title="Kutu">
            <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
          </button>
          <button type="button" class="annotate-btn" data-tool="step" data-i18n-title="ann.step" title="Adım Numarası (1, 2, 3)">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><text x="12" y="16" text-anchor="middle" font-size="11" fill="currentColor" stroke="none" font-weight="700">1</text></svg>
          </button>
          <button type="button" class="annotate-btn" data-tool="highlight" data-i18n-title="ann.highlight" title="Fosforlu Kalem">
            <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button type="button" class="annotate-btn" data-tool="blur" data-i18n-title="ann.blur" title="Sansür / Bulanıklaştır">
            <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 3"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/></svg>
          </button>
        </div>

        <div class="anim-divider"></div>

        <div class="annotate-colors">
          <button type="button" class="ann-color active" data-color="#ef4444" style="background:#ef4444"></button>
          <button type="button" class="ann-color" data-color="#f59e0b" style="background:#f59e0b"></button>
          <button type="button" class="ann-color" data-color="#10b981" style="background:#10b981"></button>
          <button type="button" class="ann-color" data-color="#3b82f6" style="background:#3b82f6"></button>
        </div>

        <div class="anim-divider"></div>

        <button type="button" class="annotate-btn" id="ann-undo" data-i18n-title="ann.undo" title="Geri Al">
          <svg viewBox="0 0 24 24"><polyline points="4 9 9 4 9 9"/><path d="M9 9h6a5 5 0 0 1 5 5v1a5 5 0 0 1-5 5H8"/></svg>
        </button>

        <button type="button" class="anim-action-btn" id="ann-copy">
          <span data-i18n="ann.copy">Kopyala</span>
        </button>

        <button type="button" class="annotate-close-btn" id="ann-close" title="Kapat (ESC)">✕</button>
      </div>
    `;

    this.canvas = this.container.querySelector('#annotate-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.toolbar = this.container.querySelector('#annotate-toolbar');
  }

  bindEvents() {
    this.toolbar?.addEventListener('pointerdown', (e) => e.stopPropagation());

    this.toolbar?.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.tool = btn.dataset.tool;
        this.toolbar.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    this.toolbar?.querySelectorAll('.ann-color').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.color = btn.dataset.color;
        this.toolbar.querySelectorAll('.ann-color').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    this.container.querySelector('#ann-undo')?.addEventListener('click', () => {
      const removed = this.actions.pop();
      if (removed?.type === 'step') this.stepCounter = Math.max(1, this.stepCounter - 1);
      this.redraw();
    });

    this.container.querySelector('#ann-copy')?.addEventListener('click', () => this.copyResult());
    this.container.querySelector('#ann-close')?.addEventListener('click', () => this.close());

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.isOpen) return;
      const pt = this.toImageCoords(e);
      if (!pt) return;

      if (this.tool === 'step') {
        this.actions.push({ type: 'step', x: pt.x, y: pt.y, num: this.stepCounter++, color: this.color });
        this.redraw();
        return;
      }

      this.isDrawing = true;
      this.canvas.setPointerCapture(e.pointerId);
      if (this.tool === 'highlight') {
        this.currentAction = { type: 'highlight', color: this.color, points: [pt] };
      } else {
        this.currentAction = { type: this.tool, color: this.color, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawing || !this.currentAction) return;
      const pt = this.toImageCoords(e);
      if (!pt) return;
      if (this.currentAction.type === 'highlight') {
        this.currentAction.points.push(pt);
      } else {
        this.currentAction.x2 = pt.x;
        this.currentAction.y2 = pt.y;
      }
      this.redraw();
    });

    this.canvas.addEventListener('pointerup', () => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      if (this.currentAction) {
        this.actions.push(this.currentAction);
        this.currentAction = null;
        this.redraw();
      }
    });
    window.addEventListener('resize', () => {
      if (this.isOpen) {
        this.syncSize();
        this.redraw();
      }
    });
  }

  getImageRectOnScreen() {
    const img = this.viewport?.image;
    if (!img) return null;
    const zoom = this.viewport.scale || 1;
    const left = this.viewport.offsetX || 0;
    const top = this.viewport.offsetY || 0;
    return {
      left,
      top,
      width: img.width * zoom,
      height: img.height * zoom,
      imgW: img.width,
      imgH: img.height,
      zoom,
    };
  }

  toImageCoords(e) {
    const r = this.getImageRectOnScreen();
    if (!r) return null;
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    return {
      x: Math.max(0, Math.min(r.imgW, (sx - r.left) / r.zoom)),
      y: Math.max(0, Math.min(r.imgH, (sy - r.top) / r.zoom)),
    };
  }

  open() {
    if (!this.viewport?.image?.bitmap) return;
    this.isOpen = true;
    this.actions = [];
    this.stepCounter = 1;
    this.container.style.display = 'block';
    this.syncSize();
    this.redraw();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.actions = [];
    this.currentAction = null;
    this.container.style.display = 'none';
  }

  syncSize() {
    const rect = this.container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  drawAction(ctx, action, scaleFactor = 1, baseBitmap = null) {
    ctx.save();
    const lw = Math.max(2, 4 * scaleFactor);
    ctx.strokeStyle = action.color;
    ctx.fillStyle = action.color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (action.type === 'arrow') {
      const dx = action.x2 - action.x1;
      const dy = action.y2 - action.y1;
      const angle = Math.atan2(dy, dx);
      const headLen = Math.max(12, 18 * scaleFactor);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(action.x1, action.y1);
      ctx.lineTo(action.x2, action.y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(action.x2, action.y2);
      ctx.lineTo(action.x2 - headLen * Math.cos(angle - Math.PI / 6), action.y2 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(action.x2 - headLen * Math.cos(angle + Math.PI / 6), action.y2 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    } else if (action.type === 'rect') {
      ctx.lineWidth = lw;
      const x = Math.min(action.x1, action.x2);
      const y = Math.min(action.y1, action.y2);
      const w = Math.abs(action.x2 - action.x1);
      const h = Math.abs(action.y2 - action.y1);
      ctx.strokeRect(x, y, w, h);
    } else if (action.type === 'highlight' && action.points.length > 1) {
      ctx.globalAlpha = 0.36;
      ctx.lineWidth = Math.max(10, 18 * scaleFactor);
      ctx.beginPath();
      ctx.moveTo(action.points[0].x, action.points[0].y);
      for (let i = 1; i < action.points.length; i++) {
        ctx.lineTo(action.points[i].x, action.points[i].y);
      }
      ctx.stroke();
    } else if (action.type === 'step') {
      const r = Math.max(12, 16 * scaleFactor);
      ctx.beginPath();
      ctx.arc(action.x, action.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2 * scaleFactor;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(action.num), action.x, action.y + 1);
    } else if (action.type === 'blur') {
      const x = Math.min(action.x1, action.x2);
      const y = Math.min(action.y1, action.y2);
      const w = Math.abs(action.x2 - action.x1);
      const h = Math.abs(action.y2 - action.y1);
      if (w > 2 && h > 2) {
        if (baseBitmap) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, w, h);
          ctx.clip();
          ctx.filter = 'blur(14px)';
          ctx.drawImage(baseBitmap, 0, 0);
          ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.fillRect(x, y, w, h);
        }
      }
    }

    ctx.restore();
  }

  redraw() {
    if (!this.isOpen) return;
    const rect = this.container.getBoundingClientRect();
    this.ctx.clearRect(0, 0, rect.width, rect.height);

    const imgRect = this.getImageRectOnScreen();
    if (!imgRect) return;

    this.ctx.save();
    this.ctx.translate(imgRect.left, imgRect.top);
    this.ctx.scale(imgRect.zoom, imgRect.zoom);

    const scaleFactor = 1 / Math.max(0.25, imgRect.zoom);
    for (const a of this.actions) {
      this.drawAction(this.ctx, a, scaleFactor, null);
    }
    if (this.currentAction) {
      this.drawAction(this.ctx, this.currentAction, scaleFactor, null);
    }

    this.ctx.restore();
  }

  async copyResult() {
    const img = this.viewport?.image;
    if (!img?.bitmap) return;

    const off = document.createElement('canvas');
    off.width = img.width;
    off.height = img.height;
    const octx = off.getContext('2d');
    octx.drawImage(img.bitmap, 0, 0, img.width, img.height);

    const scaleFactor = Math.max(1, Math.max(img.width, img.height) / 1100);
    for (const a of this.actions) {
      this.drawAction(octx, a, scaleFactor, img.bitmap);
    }

    const dataUrl = off.toDataURL('image/png');
    if (this.api?.writeClipboardImage) {
      await this.api.writeClipboardImage(dataUrl);
      this.onToast?.(t('ann.copied'));
    }
    this.close();
  }
}
