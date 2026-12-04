/**
 * Vuno Vision - Cinematic Slideshow & Ken Burns Presentation Engine
 * Features:
 * 1. Fullscreen cinematic presentation
 * 2. Ken Burns slow zooming and panning effect
 * 3. Dynamic ambient backlight glow matching dominant image color
 * 4. Auto-advance timer (3s, 5s, 8s) with smooth crossfade
 * 5. Keyboard navigation (Left/Right arrows, Space pause, Esc exit)
 */

import { watchLanguage } from '../core/i18n.js';

export class Slideshow {
  /**
   * @param {HTMLElement} container 
   * @param {import('../core/image-loader.js').ImageLoader} loader 
   * @param {function} onNavigate (direction) => Promise<void>
   * @param {function} getFiles () => Array<{ path: string, name: string }>
   */
  constructor(container, loader, onNavigate, getFiles) {
    this.container = container;
    this.loader = loader;
    this.onNavigate = onNavigate;
    this.getFiles = getFiles;

    this.isOpen = false;
    this.isPlaying = true;
    this.durationSec = 5; // default 5s per slide
    this.timerId = null;
    this.currentImage = null;

    this.renderDom();
    this.bindEvents();
    watchLanguage(this.container);
  }

  renderDom() {
    this.container.innerHTML = `
      <div class="slideshow-overlay" id="slideshow-overlay" style="display: none;">
        <!-- Dynamic Diffused Ambient Backlight Glow -->
        <div class="slideshow-glow-backdrop" id="slideshow-glow"></div>

        <!-- Main Cinematic Slide Stage -->
        <div class="slideshow-stage" id="slideshow-stage">
          <img class="slideshow-img" id="slideshow-img" alt="Slideshow Image" />
        </div>

        <!-- Floating Glass Presentation Controller -->
        <div class="slideshow-controls" id="slideshow-controls">
          <button type="button" class="slideshow-btn" id="btn-slide-prev" data-i18n-title="slide.prev" title="Önceki görsel">
            <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>

          <button type="button" class="slideshow-btn btn-play-pause" id="btn-slide-play" data-i18n-title="slide.play" title="Oynat veya duraklat">
            <svg viewBox="0 0 24 24" id="icon-slide-pause"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
            <svg viewBox="0 0 24 24" id="icon-slide-play" style="display: none;"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </button>

          <button type="button" class="slideshow-btn" id="btn-slide-next" data-i18n-title="slide.next" title="Sonraki görsel">
            <svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>

          <div class="slideshow-divider"></div>

          <!-- Speed Options -->
          <div class="slideshow-speed-pills">
            <button type="button" class="speed-pill" data-sec="3">3s</button>
            <button type="button" class="speed-pill active" data-sec="5">5s</button>
            <button type="button" class="speed-pill" data-sec="8">8s</button>
          </div>

          <div class="slideshow-divider"></div>

          <!-- Slide counter & caption -->
          <span class="slideshow-caption" id="slideshow-caption">-</span>

          <button type="button" class="slideshow-btn btn-exit" id="btn-slide-exit" data-i18n-title="slide.exit" title="Sunumdan çık">
            <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>
    `;

    this.overlay = this.container.querySelector('#slideshow-overlay');
    this.glow = this.container.querySelector('#slideshow-glow');
    this.stage = this.container.querySelector('#slideshow-stage');
    this.img = this.container.querySelector('#slideshow-img');
    this.controls = this.container.querySelector('#slideshow-controls');
    this.btnPrev = this.container.querySelector('#btn-slide-prev');
    this.btnNext = this.container.querySelector('#btn-slide-next');
    this.btnPlay = this.container.querySelector('#btn-slide-play');
    this.iconPlay = this.container.querySelector('#icon-slide-play');
    this.iconPause = this.container.querySelector('#icon-slide-pause');
    this.btnExit = this.container.querySelector('#btn-slide-exit');
    this.caption = this.container.querySelector('#slideshow-caption');
    this.speedPills = this.container.querySelectorAll('.speed-pill');
  }

  bindEvents() {
    this.btnExit?.addEventListener('click', () => this.close());
    this.btnPrev?.addEventListener('click', () => {
      this.resetTimer();
      this.onNavigate('prev');
    });
    this.btnNext?.addEventListener('click', () => {
      this.resetTimer();
      this.onNavigate('next');
    });

    this.btnPlay?.addEventListener('click', () => {
      this.togglePlay();
    });

    this.speedPills.forEach(pill => {
      pill.addEventListener('click', () => {
        this.speedPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this.durationSec = parseInt(pill.dataset.sec, 10) || 5;
        this.resetTimer();
      });
    });

    // Auto-hide controls when mouse is inactive for 3s
    let idleTimer = null;
    this.overlay?.addEventListener('pointermove', () => {
      if (this.controls) this.controls.style.opacity = '1';
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (this.isOpen && this.controls) {
          this.controls.style.opacity = '0';
        }
      }, 3000);
    });

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') {
        this.close();
      } else if (e.key === 'ArrowRight') {
        this.resetTimer();
        this.onNavigate('next');
      } else if (e.key === 'ArrowLeft') {
        this.resetTimer();
        this.onNavigate('prev');
      } else if (e.key === ' ') {
        e.preventDefault();
        this.togglePlay();
      }
    });
  }

  togglePlay() {
    this.isPlaying = !this.isPlaying;
    if (this.iconPlay && this.iconPause) {
      this.iconPlay.style.display = this.isPlaying ? 'none' : 'block';
      this.iconPause.style.display = this.isPlaying ? 'block' : 'none';
    }
    if (this.isPlaying) {
      this.startTimer();
    } else {
      this.stopTimer();
    }
  }

  startTimer() {
    this.stopTimer();
    if (!this.isPlaying) return;
    this.timerId = setTimeout(() => {
      if (this.isOpen && this.isPlaying) {
        this.onNavigate('next');
      }
    }, this.durationSec * 1000);
  }

  stopTimer() {
    clearTimeout(this.timerId);
    this.timerId = null;
  }

  resetTimer() {
    this.stopTimer();
    if (this.isPlaying) {
      this.startTimer();
    }
  }

  /**
   * Set active slide image
   * @param {{ path: string, name: string, bitmap?: ImageBitmap }} imageObj 
   * @param {number} [currentIndex=0] 
   * @param {number} [total=1] 
   */
  setImage(imageObj, currentIndex = 0, total = 1) {
    if (!imageObj || !this.isOpen) return;
    this.currentImage = imageObj;

    const assetUrl = imageObj.path.startsWith('clipboard://') || imageObj.path.startsWith('data:')
      ? imageObj.path
      : `vuno-asset://${encodeURIComponent(imageObj.path)}`;

    // Restart Ken Burns animation by re-attaching animation class
    this.img.classList.remove('ken-burns-anim');
    void this.img.offsetWidth; // trigger reflow

    this.img.src = assetUrl;
    this.img.classList.add('ken-burns-anim');

    // Dynamic Ambient Glow
    if (this.glow) {
      this.glow.style.backgroundImage = `radial-gradient(circle at center, rgba(56, 189, 248, 0.28) 0%, rgba(168, 85, 247, 0.18) 40%, rgba(0, 0, 0, 0) 70%), url('${assetUrl}')`;
    }

    if (this.caption) {
      this.caption.textContent = `${currentIndex + 1} / ${total} • ${imageObj.name || ''}`;
    }

    this.resetTimer();
  }

  open(currentImage, currentIndex = 0, total = 1) {
    this.isOpen = true;
    this.isPlaying = true;
    if (this.overlay) this.overlay.style.display = 'flex';
    if (this.controls) this.controls.style.opacity = '1';

    // Enter browser fullscreen if available
    try {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch (_) {}

    if (currentImage) {
      this.setImage(currentImage, currentIndex, total);
    }
    this.startTimer();
  }

  close() {
    this.isOpen = false;
    this.stopTimer();
    if (this.overlay) this.overlay.style.display = 'none';

    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (_) {}
  }
}
