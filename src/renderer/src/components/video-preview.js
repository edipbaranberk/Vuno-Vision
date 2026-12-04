/**
 * Vuno Vision - Lightweight Video Preview
 * Provides instant inline preview for camera-roll videos (.mp4, .webm, .mov)
 * with a dedicated non-overlapping control bar outside the video frame.
 */

import { watchLanguage } from '../core/i18n.js';
import { toVunoFileUrl } from '../core/vuno-url.js';

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export class VideoPreview {
  /**
   * @param {HTMLElement} container
   * @param {import('../core/viewport.js').CanvasViewport} viewport
   * @param {object} api window.vunoAPI
   * @param {object} callbacks { onCaptureFrame, onToast }
   */
  constructor(container, viewport, api, callbacks = {}) {
    this.container = container;
    this.viewport = viewport;
    this.api = api;
    this.onCaptureFrame = callbacks.onCaptureFrame || null;
    this.onToast = callbacks.onToast || null;
    this.onNavigate = callbacks.onNavigate || null;

    this.isOpen = false;
    this.currentPath = null;
    this.isPlaying = false;
    this.isMuted = false;
    this.isLooping = true;
    this.isScrubbing = false;

    this.renderDom();
    this.bindEvents();
    watchLanguage(this.container);
  }

  renderDom() {
    this.container.className = 'video-preview-overlay';
    this.container.style.display = 'none';

    this.container.innerHTML = `
      <!-- Inline Hardware-Accelerated Video Stage (Top Area, Never Overlapped) -->
      <div class="video-stage-wrapper" id="video-stage-wrapper">
        <video class="video-stage-element" id="video-stage-el" playsinline loop preload="metadata" crossorigin="anonymous"></video>
        <button type="button" class="video-center-play-btn" id="video-center-play" data-i18n-title="video.playPause" title="Oynat / Duraklat (Boşluk)">
          <svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4" fill="currentColor"/></svg>
        </button>
      </div>

      <!-- Dedicated Bottom Control Strip (Strictly Below Video, 0% Overlap) -->
      <div class="video-preview-bottom-strip" id="video-preview-bottom-strip">
        <div class="video-preview-toolbar" id="video-preview-toolbar">
          <div class="video-brand-badge">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="23 7 16 12 23 17 23 7"/>
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
            </svg>
            <span class="video-brand-label" data-i18n="video.badge">Video Önizleme</span>
          </div>

          <div class="anim-divider"></div>

          <!-- Previous File -->
          <button type="button" class="anim-ctrl-btn" id="btn-video-prev" data-i18n-title="video.prev" title="Önceki Medya (←)">
            <svg viewBox="0 0 24 24"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>
          </button>

          <!-- Play / Pause -->
          <button type="button" class="anim-ctrl-btn btn-play-pause" id="btn-video-play" data-i18n-title="video.playPause" title="Oynat / Duraklat (Boşluk)">
            <svg viewBox="0 0 24 24" id="video-icon-pause"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
            <svg viewBox="0 0 24 24" id="video-icon-play" style="display: none;"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </button>

          <!-- Next File -->
          <button type="button" class="anim-ctrl-btn" id="btn-video-next" data-i18n-title="video.next" title="Sonraki Medya (→)">
            <svg viewBox="0 0 24 24"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>
          </button>

          <!-- Timeline Scrubber -->
          <div class="video-timeline-group">
            <span class="video-time-label" id="video-time-current">0:00</span>
            <input type="range" class="video-seek-slider" id="video-seek-slider" min="0" max="100" step="0.1" value="0">
            <span class="video-time-label" id="video-time-total">0:00</span>
          </div>

          <!-- Mute / Volume -->
          <button type="button" class="anim-ctrl-btn" id="btn-video-mute" data-i18n-title="video.mute" title="Sesi Aç / Kapat (M)">
            <svg viewBox="0 0 24 24" id="video-icon-vol"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
            <svg viewBox="0 0 24 24" id="video-icon-muted" style="display: none;"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
          </button>

          <!-- Loop Toggle -->
          <button type="button" class="anim-ctrl-btn active" id="btn-video-loop" data-i18n-title="video.loop" title="Döngüde Oynat">
            <svg viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
          </button>

          <div class="anim-divider"></div>

          <!-- Save Current Frame as PNG -->
          <button type="button" class="anim-action-btn" id="btn-video-capture" data-i18n-title="video.captureTip" title="Anlık kareyi PNG olarak kaydet">
            <svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            <span data-i18n="video.capture">Kare Yakala</span>
          </button>
        </div>
      </div>
    `;

    this.stageWrapper = this.container.querySelector('#video-stage-wrapper');
    this.videoEl = this.container.querySelector('#video-stage-el');
    this.btnCenterPlay = this.container.querySelector('#video-center-play');
    this.toolbar = this.container.querySelector('#video-preview-toolbar');
    this.btnPrev = this.container.querySelector('#btn-video-prev');
    this.btnNext = this.container.querySelector('#btn-video-next');
    this.btnPlay = this.container.querySelector('#btn-video-play');
    this.iconPlay = this.container.querySelector('#video-icon-play');
    this.iconPause = this.container.querySelector('#video-icon-pause');
    this.seekSlider = this.container.querySelector('#video-seek-slider');
    this.timeCurrent = this.container.querySelector('#video-time-current');
    this.timeTotal = this.container.querySelector('#video-time-total');
    this.btnMute = this.container.querySelector('#btn-video-mute');
    this.iconVol = this.container.querySelector('#video-icon-vol');
    this.iconMuted = this.container.querySelector('#video-icon-muted');
    this.btnLoop = this.container.querySelector('#btn-video-loop');
    this.btnCapture = this.container.querySelector('#btn-video-capture');
  }

  bindEvents() {
    this.toolbar?.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.toolbar?.addEventListener('dblclick', (e) => e.stopPropagation());

    // Click on video stage or centered Play button toggles play/pause
    this.videoEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePlay();
    });
    this.btnCenterPlay?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePlay();
    });

    this.btnPrev?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof this.onNavigate === 'function') this.onNavigate('prev');
    });

    this.btnNext?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof this.onNavigate === 'function') this.onNavigate('next');
    });

    this.btnPlay?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePlay();
    });

    this.btnMute?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMute();
    });

    this.btnLoop?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.isLooping = !this.isLooping;
      if (this.videoEl) this.videoEl.loop = this.isLooping;
      this.btnLoop.classList.toggle('active', this.isLooping);
    });

    this.seekSlider?.addEventListener('pointerdown', () => {
      this.isScrubbing = true;
    });

    this.seekSlider?.addEventListener('input', (e) => {
      if (!this.videoEl) return;
      const dur = this.videoEl.duration;
      if (Number.isFinite(dur) && dur > 0) {
        const target = (parseFloat(e.target.value) / 100) * dur;
        this.videoEl.currentTime = target;
        if (this.timeCurrent) this.timeCurrent.textContent = formatDuration(target);
      }
    });

    window.addEventListener('pointerup', () => {
      this.isScrubbing = false;
    });

    this.videoEl?.addEventListener('loadedmetadata', () => {
      const dur = this.videoEl.duration;
      if (this.timeTotal) {
        this.timeTotal.textContent = formatDuration(dur);
      }
    });

    this.videoEl?.addEventListener('timeupdate', () => {
      if (!this.videoEl || this.isScrubbing) return;
      const cur = this.videoEl.currentTime || 0;
      const dur = this.videoEl.duration || 0;
      if (this.timeCurrent) this.timeCurrent.textContent = formatDuration(cur);
      if (this.seekSlider && Number.isFinite(dur) && dur > 0) {
        this.seekSlider.value = String((cur / dur) * 100);
      }
    });

    this.videoEl?.addEventListener('play', () => this.syncPlayIcon(true));
    this.videoEl?.addEventListener('pause', () => this.syncPlayIcon(false));
    this.videoEl?.addEventListener('ended', () => {
      if (!this.isLooping) this.syncPlayIcon(false);
    });

    // Capture current video frame as PNG
    this.btnCapture?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.captureCurrentFrame();
    });
  }

  syncPlayIcon(playing) {
    this.isPlaying = playing;
    if (this.iconPlay && this.iconPause) {
      this.iconPlay.style.display = playing ? 'none' : 'block';
      this.iconPause.style.display = playing ? 'block' : 'none';
    }
    if (this.btnCenterPlay) {
      this.btnCenterPlay.style.display = playing ? 'none' : 'flex';
    }
  }

  togglePlay() {
    if (!this.videoEl || !this.isOpen) return;
    if (this.videoEl.paused) {
      this.videoEl.play().catch(() => {});
    } else {
      this.videoEl.pause();
    }
  }

  pause() {
    if (this.videoEl && !this.videoEl.paused) {
      this.videoEl.pause();
    }
  }

  toggleMute() {
    if (!this.videoEl) return;
    this.isMuted = !this.isMuted;
    this.videoEl.muted = this.isMuted;
    if (this.iconVol && this.iconMuted) {
      this.iconVol.style.display = this.isMuted ? 'none' : 'block';
      this.iconMuted.style.display = this.isMuted ? 'block' : 'none';
    }
  }

  /**
   * Capture current frame at full video resolution and pass to export dialog
   */
  captureCurrentFrame() {
    if (!this.videoEl || !this.videoEl.videoWidth || !this.videoEl.videoHeight) return;
    this.pause();

    const w = this.videoEl.videoWidth;
    const h = this.videoEl.videoHeight;
    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext('2d');
    ctx.drawImage(this.videoEl, 0, 0, w, h);

    offscreen.toBlob((blob) => {
      if (blob && typeof this.onCaptureFrame === 'function') {
        this.onCaptureFrame(blob, w, h, this.currentPath);
      }
    }, 'image/png');
  }

  /**
   * Check active gallery item and open/close video preview accordingly
   * @param {object} imageData
   */
  check(imageData) {
    if (imageData && imageData.isVideo && imageData.path) {
      this.open(imageData);
    } else {
      this.close();
    }
  }

  open(imageData) {
    this.isOpen = true;
    this.currentPath = imageData.path;
    document.body.classList.add('video-preview-active');
    this.container.style.display = 'flex';

    if (this.videoEl) {
      this.videoEl.style.display = 'block';
      try {
        this.videoEl.pause();
      } catch (_) {}

      // Render cached poster bitmap so switching videos in filmstrip shows instant frame with zero black flash
      if (imageData.bitmap && imageData.width && imageData.height) {
        try {
          const pc = document.createElement('canvas');
          const maxP = 960;
          const sc = Math.min(1, maxP / Math.max(imageData.width, imageData.height));
          pc.width = Math.max(1, Math.round(imageData.width * sc));
          pc.height = Math.max(1, Math.round(imageData.height * sc));
          pc.getContext('2d').drawImage(imageData.bitmap, 0, 0, pc.width, pc.height);
          this.videoEl.poster = pc.toDataURL('image/jpeg', 0.85);
        } catch (_) {}
      } else {
        this.videoEl.removeAttribute('poster');
      }

      const url = imageData.videoUrl || toVunoFileUrl(imageData.path);
      if (this.videoEl.src !== url) {
        this.videoEl.src = url;
        this.videoEl.load();
      }
      this.videoEl.loop = this.isLooping;
      this.videoEl.muted = this.isMuted;
      try {
        this.videoEl.currentTime = 0;
      } catch (_) {}
      if (this.seekSlider) this.seekSlider.value = '0';
      if (this.timeCurrent) this.timeCurrent.textContent = '0:00';
      if (this.timeTotal) this.timeTotal.textContent = formatDuration(imageData.duration || 0);
      this.syncPlayIcon(false);
    }
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.currentPath = null;
    document.body.classList.remove('video-preview-active');
    this.container.style.display = 'none';
    if (this.videoEl) {
      try {
        this.videoEl.pause();
        this.videoEl.removeAttribute('src');
        this.videoEl.load();
      } catch (_) {}
    }
  }
}
