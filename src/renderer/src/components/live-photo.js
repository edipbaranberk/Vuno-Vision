/**
 * Vuno Vision - Apple Live Photos Component
 * Detects companion .mov / .mp4 videos for HEIC/JPEG photos
 * Plays motion preview silently on hover or press with smooth crossfade
 */

import { watchLanguage } from '../core/i18n.js';
import { toVunoFileUrl } from '../core/vuno-url.js';

export class LivePhoto {
  /**
   * @param {HTMLElement} container 
   * @param {object} api window.vunoAPI
   * @param {import('../core/viewport.js').CanvasViewport} viewport 
   */
  constructor(container, api, viewport) {
    this.container = container;
    this.api = api;
    this.viewport = viewport;

    this.activeCompanion = null;
    this.isPlaying = false;

    this.renderDom();
    this.bindEvents();
    watchLanguage(this.container);
  }

  renderDom() {
    this.container.innerHTML = `
      <div class="live-photo-wrapper" id="live-photo-wrapper" style="display: none;">
        <!-- Apple-style pulsating Live Badge -->
        <button type="button" class="live-photo-badge" id="live-badge" data-i18n-title="live.tip" title="Canlı fotoğrafı oynatmak için üzerine gelin veya basılı tutun">
          <span class="live-rings">
            <span class="ring ring-1"></span>
            <span class="ring ring-2"></span>
          </span>
          <span class="live-label" data-i18n="live.badge">CANLI</span>
        </button>

        <!-- Silent motion video overlay -->
        <video class="live-photo-video" id="live-video" muted loop playsinline preload="auto" style="display: none;"></video>
      </div>
    `;

    this.wrapper = this.container.querySelector('#live-photo-wrapper');
    this.badge = this.container.querySelector('#live-badge');
    this.video = this.container.querySelector('#live-video');
  }

  bindEvents() {
    // Hover or hold on badge triggers live playback
    this.badge?.addEventListener('pointerenter', () => this.play());
    this.badge?.addEventListener('pointerleave', () => this.stop());
    this.badge?.addEventListener('pointerdown', () => this.play());
    window.addEventListener('pointerup', () => {
      if (this.isPlaying) this.stop();
    });

    // Also support holding down Space or Alt when badge is visible
    window.addEventListener('keydown', (e) => {
      if (this.activeCompanion && (e.key === 'Alt' || (e.key === ' ' && !e.target.matches('input, textarea')))) {
        if (!this.isPlaying) this.play();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (this.activeCompanion && (e.key === 'Alt' || e.key === ' ')) {
        if (this.isPlaying) this.stop();
      }
    });
  }

  /**
   * Check if current image has a companion video
   * @param {string} imagePath 
   */
  async check(imagePath) {
    this.stop();
    this.activeCompanion = null;
    if (this.wrapper) this.wrapper.style.display = 'none';

    if (!imagePath || !this.api || typeof this.api.checkLivePhoto !== 'function') {
      return;
    }

    try {
      const res = await this.api.checkLivePhoto(imagePath);
      if (res && res.hasCompanion && res.videoPath) {
        this.activeCompanion = res;
        if (this.video) {
          this.video.src = toVunoFileUrl(res.videoPath);
          this.video.load();
        }
        if (this.wrapper) {
          this.wrapper.style.display = 'block';
        }
      }
    } catch (_) {
      this.activeCompanion = null;
    }
  }

  play() {
    if (!this.activeCompanion || !this.video) return;
    this.isPlaying = true;
    this.badge?.classList.add('playing');
    this.video.style.display = 'block';
    this.video.currentTime = 0;
    this.video.play().catch(() => {});
  }

  stop() {
    this.isPlaying = false;
    this.badge?.classList.remove('playing');
    if (this.video) {
      this.video.pause();
      this.video.style.display = 'none';
    }
  }
}
