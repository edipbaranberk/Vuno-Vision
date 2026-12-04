/**
 * Vuno Vision - Animated GIF / WebP / APNG Frame-by-Frame Player & Extractor
 * Features:
 * 1. Frame stepping (backward / forward)
 * 2. Playback speed adjustment (0.25x, 0.5x, 1x, 2x)
 * 3. One-click lossless frame export as PNG ("Bu Kareyi Kaydet")
 */

import { t, watchLanguage } from '../core/i18n.js';

export class AnimatedPlayer {
  /**
   * @param {HTMLElement} container 
   * @param {import('../core/viewport.js').CanvasViewport} viewport 
   * @param {object} api window.vunoAPI
   * @param {function} onSaveFrame (frameBlob) => void
   */
  constructor(container, viewport, api, onSaveFrame) {
    this.container = container;
    this.viewport = viewport;
    this.api = api;
    this.onSaveFrame = onSaveFrame;

    this.isOpen = false;
    this.isPlaying = true;
    this.speed = 1.0;
    this.currentFrame = 1;
    this.totalFrames = 1;

    this.renderDom();
    this.bindEvents();
    watchLanguage(this.container);
  }

  renderDom() {
    this.container.innerHTML = `
      <div class="animated-toolbar" id="animated-toolbar" style="display: none;">
        <div class="anim-brand">
          <svg viewBox="0 0 24 24" class="film-icon">
            <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/>
            <line x1="7" y1="2" x2="7" y2="22"/>
            <line x1="17" y1="2" x2="17" y2="22"/>
            <line x1="2" y1="12" x2="22" y2="12"/>
            <line x1="2" y1="7" x2="7" y2="7"/>
            <line x1="2" y1="17" x2="7" y2="17"/>
            <line x1="17" y1="17" x2="22" y2="17"/>
            <line x1="17" y1="7" x2="22" y2="7"/>
          </svg>
          <span class="anim-title" data-i18n="anim.title">Animasyon</span>
        </div>

        <div class="anim-divider"></div>

        <!-- Frame Navigation Controls -->
        <button type="button" class="anim-ctrl-btn" id="btn-anim-prev" data-i18n-title="anim.prev" title="Önceki kare">
          <svg viewBox="0 0 24 24"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>
        </button>

        <button type="button" class="anim-ctrl-btn btn-play-pause" id="btn-anim-play" data-i18n-title="anim.play" title="Oynat veya duraklat">
          <svg viewBox="0 0 24 24" id="anim-icon-pause"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
          <svg viewBox="0 0 24 24" id="anim-icon-play" style="display: none;"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        </button>

        <button type="button" class="anim-ctrl-btn" id="btn-anim-next" data-i18n-title="anim.next" title="Sonraki kare">
          <svg viewBox="0 0 24 24"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>
        </button>

        <div class="anim-divider"></div>

        <!-- Playback Speeds -->
        <div class="anim-speed-pills">
          <button type="button" class="anim-pill" data-speed="0.25">0.25x</button>
          <button type="button" class="anim-pill" data-speed="0.5">0.5x</button>
          <button type="button" class="anim-pill active" data-speed="1">1x</button>
          <button type="button" class="anim-pill" data-speed="2">2x</button>
        </div>

        <div class="anim-divider"></div>

        <!-- Frame Counter & Save Button -->
        <span class="anim-counter" id="anim-counter" data-i18n="anim.counter">Kare ayrıştırıcı</span>

        <button type="button" class="anim-action-btn" id="btn-save-frame" data-i18n-title="anim.saveTip" title="Bu kareyi PNG olarak kaydet">
          <svg viewBox="0 0 24 24"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          <span data-i18n="anim.save">Kareyi kaydet (PNG)</span>
        </button>

        <button type="button" class="anim-close-btn" id="btn-close-anim" title="Kapat">&times;</button>
      </div>
    `;

    this.toolbar = this.container.querySelector('#animated-toolbar');
    this.btnPrev = this.container.querySelector('#btn-anim-prev');
    this.btnNext = this.container.querySelector('#btn-anim-next');
    this.btnPlay = this.container.querySelector('#btn-anim-play');
    this.iconPlay = this.container.querySelector('#anim-icon-play');
    this.iconPause = this.container.querySelector('#anim-icon-pause');
    this.counter = this.container.querySelector('#anim-counter');
    this.btnSaveFrame = this.container.querySelector('#btn-save-frame');
    this.btnClose = this.container.querySelector('#btn-close-anim');
    this.speedPills = this.container.querySelectorAll('.anim-pill');
  }

  bindEvents() {
    this.btnClose?.addEventListener('click', () => this.close());

    this.btnPlay?.addEventListener('click', () => {
      const isPlaying = this.viewport?.toggleAnimation?.();
      this.setPlayingState(!!isPlaying);
    });

    this.btnPrev?.addEventListener('click', () => {
      this.viewport?.stepFrame?.(-1);
      this.setPlayingState(false);
    });

    this.btnNext?.addEventListener('click', () => {
      this.viewport?.stepFrame?.(1);
      this.setPlayingState(false);
    });

    this.speedPills.forEach(pill => {
      pill.addEventListener('click', () => {
        this.speedPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this.speed = parseFloat(pill.dataset.speed) || 1.0;
        this.viewport?.setPlaybackSpeed?.(this.speed);
      });
    });

    this.btnSaveFrame?.addEventListener('click', () => {
      if (typeof this.onSaveFrame === 'function') {
        this.onSaveFrame();
      }
    });

    // Listen to real-time frame changes from viewport
    this.viewport?.onFrameChange?.(({ current, total, isPlaying }) => {
      this.updateCounter(current, total);
      this.setPlayingState(isPlaying);
    });
  }

  setPlayingState(isPlaying) {
    this.isPlaying = isPlaying;
    if (this.iconPlay && this.iconPause) {
      this.iconPlay.style.display = isPlaying ? 'none' : 'block';
      this.iconPause.style.display = isPlaying ? 'block' : 'none';
    }
  }

  updateCounter(current, total) {
    if (this.counter) {
      this.counter.textContent = t('anim.frames', { current, total });
    }
  }

  check(format, imageData) {
    const fmt = (format || '').toLowerCase();
    const isAnim = imageData?.isAnimated || (fmt === 'gif' || fmt === 'webp' || fmt === 'apng');
    if (isAnim && imageData?.frames && imageData.frames.length > 1) {
      this.open(imageData.frames.length);
    } else {
      this.close();
    }
  }

  open(totalFrames = 1) {
    this.isOpen = true;
    this.setPlayingState(true);
    this.updateCounter(1, totalFrames);
    if (this.toolbar) this.toolbar.style.display = 'flex';
  }

  close() {
    this.isOpen = false;
    this.viewport?.pauseAnimation?.();
    if (this.toolbar) this.toolbar.style.display = 'none';
  }
}
