/**
 * Vuno Vision - High Performance HTML5 Canvas Viewport
 * Complete GPU render pipeline with cursor-centered zoom, bounded pan, 100% pixel mode,
 * micro-crossfade transitions, and 0% idle CPU on-demand rendering.
 */

import { EditState } from './edit-state.js';

export class CanvasViewport {
  /**
   * @param {HTMLCanvasElement} canvas 
   * @param {HTMLElement} container 
   */
  constructor(canvas, container) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });

    // Active image
    this.image = null; // { bitmap, width, height, path }
    // Previous image for micro-crossfade transition
    this.previousImage = null;
    this.transitionStartTime = 0;
    this.transitionDuration = 130; // 130ms snappy micro-transition
    this.isTransitioning = false;

    // Viewport transform state
    this.scale = 1.0;
    this.offsetX = 0;
    this.offsetY = 0;

    // Target transform state for smooth animation lerping
    this.targetScale = 1.0;
    this.targetOffsetX = 0;
    this.targetOffsetY = 0;

    // Dimensions
    this.cssWidth = 0;
    this.cssHeight = 0;
    this.dpr = window.devicePixelRatio || 1;

    // Fit scale baseline
    this.fitScale = 1.0;
    this.maxScale = 32.0; // 32x maximum zoom

    // Interaction state
    this.isDragging = false;
    this.isSpacePressed = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.lastOffsetX = 0;
    this.lastOffsetY = 0;

    // Animation loop state
    this.rafId = null;
    this.isAnimating = false;

    // Color Picker State
    this.isColorPickerActive = false;
    this.onColorPickCallback = null;
    this.pickerCanvas = null;
    this.pickerCtx = null;

    // Non-destructive Edit State
    this.editState = new EditState();

    // Callbacks
    this.onStateChangeCallbacks = new Set();
    this.onCanvasClickCallbacks = new Set();
    this.onCanvasDblClickCallbacks = new Set();

    // Animated Media Playback State (GIF / WebP / APNG)
    this.animTimer = null;
    this.currentFrameIndex = 0;
    this.isAnimPlaying = true;
    this.animSpeed = 1.0;
    this.onFrameChangeCallbacks = new Set();

    this.initEvents();
    this.resize();
  }

  /**
   * Initialize mouse, keyboard, gesture, and resize listeners
   */
  initEvents() {
    // Window/Container Resize Observer
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.resizeObserver.observe(this.container);

    // Track Space key for Space + Drag pan
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.repeat && !this.isSpacePressed) {
        this.isSpacePressed = true;
        if (this.image) {
          this.canvas.style.cursor = 'grab';
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.isSpacePressed = false;
        if (this.image && !this.isDragging) {
          this.updateCursor();
        }
      }
    });

    // Reset stuck drag/space state if window loses focus (e.g. Alt+Tab while holding Space)
    window.addEventListener('blur', () => {
      if (this.isSpacePressed || this.isDragging) {
        this.isSpacePressed = false;
        this.isDragging = false;
        this.pointerDownOnCanvas = false;
        this.updateCursor();
      }
    });

    // Mouse Wheel - Cursor Centered Zoom (Wheel & Ctrl+Wheel)
    this.container.addEventListener('wheel', (e) => {
      if (!this.image) return;
      if (e.target !== this.canvas) return; // Ignore wheel when over UI overlays
      e.preventDefault();

      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Smooth step factor (1.18x per standard tick)
      const zoomFactor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      this.zoomAt(mouseX, mouseY, zoomFactor);
    }, { passive: false });

    // Pointer Down (Mouse Drag & Space + Drag & Color Picker)
    this.container.addEventListener('pointerdown', (e) => {
      if (!this.image || e.button !== 0) return; // Primary left button only
      // Do not pan or capture pointer if clicking HUD, filmstrip or other UI elements!
      if (e.target !== this.canvas) return;

      this.pointerDownOnCanvas = true;
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      this.pointerDownTime = performance.now();
      this.hasPanned = false;

      if (this.isColorPickerActive) {
        this.handleColorPick(e);
        return;
      }

      // Can pan if image is larger than viewport or space key is held
      const canPan = this.canPan() || this.isSpacePressed;
      if (!canPan) return;

      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastOffsetX = this.targetOffsetX;
      this.lastOffsetY = this.targetOffsetY;
      this.canvas.style.cursor = 'grabbing';
      this.container.setPointerCapture(e.pointerId);
    });

    // Pointer Move
    this.container.addEventListener('pointermove', (e) => {
      if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 5) {
        this.hasPanned = true;
      }

      if (!this.isDragging || !this.image) return;

      const deltaX = e.clientX - this.dragStartX;
      const deltaY = e.clientY - this.dragStartY;

      const rawX = this.lastOffsetX + deltaX;
      const rawY = this.lastOffsetY + deltaY;

      // Apply bounded pan constraints
      const bounded = this.clampOffsets(rawX, rawY, this.scale);
      this.targetOffsetX = bounded.x;
      this.targetOffsetY = bounded.y;
      this.offsetX = bounded.x;
      this.offsetY = bounded.y;

      this.requestRender();
    });

    // Pointer Up / Cancel
    const endDrag = (e) => {
      const startedOnCanvas = this.pointerDownOnCanvas;
      this.pointerDownOnCanvas = false;

      const isClick = startedOnCanvas &&
                      e.target === this.canvas &&
                      !this.hasPanned && 
                      (performance.now() - this.pointerDownTime < 400) &&
                      (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) < 6);

      if (this.isDragging) {
        this.isDragging = false;
        this.updateCursor();
        try {
          this.container.releasePointerCapture(e.pointerId);
        } catch (_) {}
        // One sharp frame after the low-quality drag frames.
        this.requestRender();
      }

      if (isClick && !this.isColorPickerActive && this.image) {
        for (const cb of this.onCanvasClickCallbacks) {
          cb(e);
        }
      }
    };

    this.container.addEventListener('pointerup', endDrag);
    this.container.addEventListener('pointercancel', endDrag);

    // Double Click: Toggle Fit to Window ↔ 100% Actual Size
    this.container.addEventListener('dblclick', (e) => {
      if (this.isColorPickerActive || !this.image) return;
      // Do not trigger canvas zoom when double-clicking buttons or filmstrip items!
      if (e.target !== this.canvas) return;

      for (const cb of this.onCanvasDblClickCallbacks) {
        cb(e);
      }

      const rect = this.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // If within 10% of fitScale, zoom to 100% (1.0), otherwise return to Fit
      if (Math.abs(this.scale - this.fitScale) < 0.1) {
        this.zoomTo(1.0, mouseX, mouseY);
      } else {
        this.fitToWindow();
      }
    });
  }

  /**
   * Determine if image is currently larger than viewport
   */
  canPan() {
    if (!this.image) return false;
    const { width: imgW, height: imgH } = this.getEffectiveDimensions();
    const w = imgW * this.scale;
    const h = imgH * this.scale;
    return w > this.cssWidth || h > this.cssHeight;
  }

  updateCursor() {
    if (this.isColorPickerActive) {
      this.canvas.style.cursor = 'crosshair';
    } else if (!this.image) {
      this.canvas.style.cursor = 'default';
    } else if (this.isSpacePressed || this.canPan()) {
      this.canvas.style.cursor = 'grab';
    } else {
      this.canvas.style.cursor = 'default';
    }
  }

  /**
   * Clamp panning offsets so the image cannot be dragged completely off-screen
   * @param {number} x 
   * @param {number} y 
   * @param {number} scale 
   */
  clampOffsets(x, y, scale) {
    if (!this.image) return { x, y };

    const { width: eW, height: eH } = this.getEffectiveDimensions();
    const imgW = eW * scale;
    const imgH = eH * scale;
    const overscroll = 60; // 60px aesthetic overscroll margin

    let clampedX = x;
    let clampedY = y;

    if (imgW <= this.cssWidth) {
      // Centered horizontally if smaller than viewport
      clampedX = (this.cssWidth - imgW) / 2;
    } else {
      const minX = this.cssWidth - imgW - overscroll;
      const maxX = overscroll;
      clampedX = Math.max(minX, Math.min(maxX, x));
    }

    if (imgH <= this.cssHeight) {
      // Centered vertically if smaller than viewport
      clampedY = (this.cssHeight - imgH) / 2;
    } else {
      const minY = this.cssHeight - imgH - overscroll;
      const maxY = overscroll;
      clampedY = Math.max(minY, Math.min(maxY, y));
    }

    return { x: clampedX, y: clampedY };
  }

  /**
   * Resize canvas backing resolution and CSS pixels according to devicePixelRatio
   */
  resize() {
    const rect = this.container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    this.cssWidth = rect.width;
    this.cssHeight = rect.height;
    this.dpr = window.devicePixelRatio || 1;

    // Backing store resolution
    this.canvas.width = Math.round(this.cssWidth * this.dpr);
    this.canvas.height = Math.round(this.cssHeight * this.dpr);
    this.canvas.style.width = `${this.cssWidth}px`;
    this.canvas.style.height = `${this.cssHeight}px`;

    if (this.image) {
      this.fitToWindow();
    } else {
      this.requestRender();
    }
  }

  /**
   * Set new image bitmap with optional micro-crossfade transition
   * @param {{ bitmap: ImageBitmap, width: number, height: number, path: string }} newImage 
   * @param {boolean} shouldFit 
   * @param {boolean} withTransition 
   */
  setImage(newImage, shouldFit = true, withTransition = false) {
    // If another transition was active, finish it immediately (rapid navigation support)
    if (this.isTransitioning) {
      this.isTransitioning = false;
      this.previousImage = null;
    }

    if (withTransition && this.image && this.image.bitmap && newImage && newImage.bitmap) {
      this.previousImage = this.image;
      this.isTransitioning = true;
      this.transitionStartTime = performance.now();
    } else {
      this.previousImage = null;
      this.isTransitioning = false;
    }

    this.stopAnimation();
    this.currentFrameIndex = 0;
    this.isAnimPlaying = true;

    this.image = newImage;

    if (this.image) {
      if (shouldFit) {
        // Immediate fit snap on new image: no zoom lerp from previous image!
        this.fitToWindow(true);
      } else {
        this.requestRender();
      }

      if (this.image.frames && this.image.frames.length > 1) {
        this.startAnimation();
      }
    } else {
      this.requestRender();
    }

    this.updateCursor();
  }

  /**
   * Fit to Window (unclipped, aspect ratio preserved, centered)
   * @param {boolean} immediate If true, snaps immediately without lerp animation
   */
  fitToWindow(immediate = false) {
    if (!this.image || this.cssWidth === 0 || this.cssHeight === 0) return;

    const { width: imgW, height: imgH } = this.getEffectiveDimensions();
    if (imgW === 0 || imgH === 0) return;

    const scaleW = this.cssWidth / imgW;
    const scaleH = this.cssHeight / imgH;

    // Squeeze to fit window without cutting edges
    const newScale = Math.min(scaleW, scaleH);
    this.fitScale = newScale;

    // Centered offset
    const newOffsetX = (this.cssWidth - imgW * newScale) / 2;
    const newOffsetY = (this.cssHeight - imgH * newScale) / 2;

    if (immediate) {
      this.scale = newScale;
      this.offsetX = newOffsetX;
      this.offsetY = newOffsetY;
      this.targetScale = newScale;
      this.targetOffsetX = newOffsetX;
      this.targetOffsetY = newOffsetY;
      this.isAnimating = false;
      this.requestRender();
      this.notifyStateChange();
    } else {
      this.animateTo(newScale, newOffsetX, newOffsetY);
    }
  }

  /**
   * Fit image inside a padded safe box so toolbars never overlap the photo edges
   * @param {{ top?: number, bottom?: number, left?: number, right?: number }} pad
   * @param {boolean} [immediate=true]
   */
  fitToSafeBox(pad = {}, immediate = true) {
    if (!this.image || this.cssWidth === 0 || this.cssHeight === 0) return;

    const { width: imgW, height: imgH } = this.getEffectiveDimensions();
    if (imgW === 0 || imgH === 0) return;

    const top = pad.top || 0;
    const bottom = pad.bottom || 0;
    const left = pad.left || 0;
    const right = pad.right || 0;

    const availW = Math.max(120, this.cssWidth - left - right);
    const availH = Math.max(120, this.cssHeight - top - bottom);

    const newScale = Math.min(availW / imgW, availH / imgH);
    const newOffsetX = left + (availW - imgW * newScale) / 2;
    const newOffsetY = top + (availH - imgH * newScale) / 2;

    if (immediate) {
      this.scale = newScale;
      this.offsetX = newOffsetX;
      this.offsetY = newOffsetY;
      this.targetScale = newScale;
      this.targetOffsetX = newOffsetX;
      this.targetOffsetY = newOffsetY;
      this.isAnimating = false;
      this.requestRender();
      this.notifyStateChange();
    } else {
      this.animateTo(newScale, newOffsetX, newOffsetY);
    }
  }

  /**
   * 100% Actual Size Mode (1 image pixel = 1 CSS pixel)
   */
  actualSize() {
    if (!this.image) return;
    this.zoomTo(1.0, this.cssWidth / 2, this.cssHeight / 2);
  }

  /**
   * Zoom by fixed factor (+20% or -20%) centered on viewport center
   * @param {number} factor 
   */
  stepZoom(factor) {
    if (!this.image) return;
    this.zoomAt(this.cssWidth / 2, this.cssHeight / 2, factor);
  }

  /**
   * Mouse Cursor Centered Zoom
   * Formula:
   *   imagePoint = (mouse - offset) / oldScale
   *   newOffset = mouse - imagePoint * newScale
   * @param {number} mouseX 
   * @param {number} mouseY 
   * @param {number} factor 
   */
  zoomAt(mouseX, mouseY, factor) {
    if (!this.image) return;

    const oldScale = this.targetScale;
    let newScale = oldScale * factor;

    // Scale limits: lower bound = fitScale * 0.85 (minimum 0.02), upper bound = 32x
    const minScale = Math.max(0.02, this.fitScale * 0.85);
    newScale = Math.max(minScale, Math.min(this.maxScale, newScale));

    const imagePointX = (mouseX - this.targetOffsetX) / oldScale;
    const imagePointY = (mouseY - this.targetOffsetY) / oldScale;

    const rawOffsetX = mouseX - imagePointX * newScale;
    const rawOffsetY = mouseY - imagePointY * newScale;

    const bounded = this.clampOffsets(rawOffsetX, rawOffsetY, newScale);
    this.animateTo(newScale, bounded.x, bounded.y);
  }

  /**
   * Zoom to explicit scale centered at a specific point
   * @param {number} targetScale 
   * @param {number} centerX 
   * @param {number} centerY 
   */
  zoomTo(targetScale, centerX, centerY) {
    if (!this.image) return;

    const oldScale = this.targetScale;
    const minScale = Math.max(0.02, this.fitScale * 0.85);
    const clampedScale = Math.max(minScale, Math.min(this.maxScale, targetScale));

    const imagePointX = (centerX - this.targetOffsetX) / oldScale;
    const imagePointY = (centerY - this.targetOffsetY) / oldScale;

    const rawOffsetX = centerX - imagePointX * clampedScale;
    const rawOffsetY = centerY - imagePointY * clampedScale;

    const bounded = this.clampOffsets(rawOffsetX, rawOffsetY, clampedScale);
    this.animateTo(clampedScale, bounded.x, bounded.y);
  }

  /**
   * Start smooth physics / lerp animation
   */
  animateTo(scale, offsetX, offsetY) {
    this.targetScale = scale;
    this.targetOffsetX = offsetX;
    this.targetOffsetY = offsetY;

    if (!this.isAnimating) {
      this.isAnimating = true;
      this.animateLoop();
    }
  }

  /**
   * Responsive lerp loop (60/120/144Hz physics spring)
   */
  animateLoop() {
    if (!this.isAnimating) return;

    const lerpRate = 0.28;
    const diffScale = this.targetScale - this.scale;
    const diffX = this.targetOffsetX - this.offsetX;
    const diffY = this.targetOffsetY - this.offsetY;

    const isClose = Math.abs(diffScale) < 0.001 && Math.abs(diffX) < 0.2 && Math.abs(diffY) < 0.2;

    if (isClose && !this.isTransitioning) {
      this.scale = this.targetScale;
      this.offsetX = this.targetOffsetX;
      this.offsetY = this.targetOffsetY;
      this.isAnimating = false;
      this.render();
      this.notifyStateChange();
      this.updateCursor();
      return;
    }

    this.scale += diffScale * lerpRate;
    this.offsetX += diffX * lerpRate;
    this.offsetY += diffY * lerpRate;

    this.render();
    this.notifyStateChange();

    this.rafId = requestAnimationFrame(() => this.animateLoop());
  }

  /**
   * Request a single render frame when idle
   */
  requestRender() {
    if (!this.isAnimating) {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = requestAnimationFrame(() => {
        this.render();
        this.notifyStateChange();
      });
    }
  }

  /**
   * Core GPU Canvas 2D Render Pipeline
   */
  render() {
    const { ctx, dpr, cssWidth, cssHeight, image, scale, offsetX, offsetY } = this;

    // Reset transform to DPR
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    if (!image || !image.bitmap) return;

    // Handle micro-crossfade transition
    let transitionProgress = 1.0;
    if (this.isTransitioning && this.previousImage && this.previousImage.bitmap) {
      const elapsed = performance.now() - this.transitionStartTime;
      transitionProgress = Math.min(1.0, elapsed / this.transitionDuration);

      if (transitionProgress < 1.0) {
        // Draw previous image fading out
        ctx.save();
        ctx.globalAlpha = 1.0 - transitionProgress;
        ctx.translate(offsetX, offsetY);
        ctx.scale(scale, scale);
        ctx.drawImage(this.previousImage.bitmap, 0, 0);
        ctx.restore();
      } else {
        this.isTransitioning = false;
        this.previousImage = null;
      }
    }

    // Pixel zoom stays unsmoothed. Dragging and zoom easing use fast filtering.
    // A settled photo is sharp; images above 8 megapixels stay on medium so a 48MP frame does not stall.
    if (scale >= 4.0) {
      ctx.imageSmoothingEnabled = false;
    } else {
      ctx.imageSmoothingEnabled = true;
      const pixels = (image.width || 0) * (image.height || 0);
      if (this.isDragging || this.isAnimating) {
        ctx.imageSmoothingQuality = 'low';
      } else {
        ctx.imageSmoothingQuality = pixels > 8000000 ? 'medium' : 'high';
      }
    }

    // Draw active image
    ctx.save();
    if (this.isTransitioning) {
      ctx.globalAlpha = transitionProgress;
    }
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const { width: EW, height: EH, cropX, cropY, cropW, cropH } = this.getEffectiveDimensions();
    const { rotation, flipX, flipY, straighten } = this.editState;

    // Translate to center of output frame
    ctx.translate(EW / 2, EH / 2);

    // Apply rotation + straighten
    const totalAngleRad = ((rotation + straighten) * Math.PI) / 180;
    if (totalAngleRad !== 0) {
      ctx.rotate(totalAngleRad);
    }

    // Apply flip
    if (flipX || flipY) {
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    }

    // Clip crop box if active
    if (this.editState.crop) {
      ctx.beginPath();
      ctx.rect(-cropW / 2, -cropH / 2, cropW, cropH);
      ctx.clip();
    }

    // Center of crop in original image coordinates
    const CX = cropX + cropW / 2;
    const CY = cropY + cropH / 2;

    const activeBmp = (image.frames && image.frames.length > 1 && image.frames[this.currentFrameIndex])
      ? image.frames[this.currentFrameIndex].bitmap
      : image.bitmap;

    ctx.drawImage(activeBmp, -CX, -CY);
    ctx.restore();

    // If still transitioning, keep rAF running
    if (this.isTransitioning && !this.isAnimating) {
      this.rafId = requestAnimationFrame(() => this.render());
    }
  }

  /**
   * Start frame playback loop for animated media
   */
  startAnimation() {
    this.stopAnimation();
    if (!this.image || !this.image.frames || this.image.frames.length <= 1) return;
    this.isAnimPlaying = true;

    const scheduleNextFrame = () => {
      if (!this.isAnimPlaying || !this.image || !this.image.frames) return;
      const total = this.image.frames.length;
      const currentFrame = this.image.frames[this.currentFrameIndex];
      const duration = (currentFrame?.duration || 100) / this.animSpeed;
      const next = (this.currentFrameIndex + 1) % total;
      this.image.ensureFrame?.(next).catch(() => {});

      this.animTimer = setTimeout(async () => {
        if (!this.isAnimPlaying || !this.image || !this.image.frames) return;
        try {
          if (this.image.ensureFrame) await this.image.ensureFrame(next);
        } catch (_) {}
        if (!this.isAnimPlaying || !this.image) return;
        this.currentFrameIndex = next;
        this.requestRender();
        this.notifyFrameChange();
        scheduleNextFrame();
      }, Math.max(16, duration));
    };

    scheduleNextFrame();
  }

  stopAnimation() {
    if (this.animTimer) {
      clearTimeout(this.animTimer);
      this.animTimer = null;
    }
  }

  pauseAnimation() {
    this.isAnimPlaying = false;
    this.stopAnimation();
  }

  resumeAnimation() {
    if (this.image && this.image.frames && this.image.frames.length > 1) {
      this.isAnimPlaying = true;
      this.startAnimation();
    }
  }

  toggleAnimation() {
    if (this.isAnimPlaying) {
      this.pauseAnimation();
    } else {
      this.resumeAnimation();
    }
    return this.isAnimPlaying;
  }

  async stepFrame(delta) {
    if (!this.image || !this.image.frames || this.image.frames.length <= 1) return;
    this.pauseAnimation();
    const len = this.image.frames.length;
    this.currentFrameIndex = (this.currentFrameIndex + delta + len) % len;
    try {
      if (this.image.ensureFrame) await this.image.ensureFrame(this.currentFrameIndex);
    } catch (_) {}
    this.requestRender();
    this.notifyFrameChange();
  }

  async setFrame(index) {
    if (!this.image || !this.image.frames || this.image.frames.length <= 1) return;
    this.currentFrameIndex = Math.max(0, Math.min(index, this.image.frames.length - 1));
    try {
      if (this.image.ensureFrame) await this.image.ensureFrame(this.currentFrameIndex);
    } catch (_) {}
    this.requestRender();
    this.notifyFrameChange();
  }

  setPlaybackSpeed(speed) {
    this.animSpeed = Math.max(0.1, speed || 1.0);
    if (this.isAnimPlaying) {
      this.startAnimation();
    }
  }

  onFrameChange(callback) {
    if (typeof callback === 'function') {
      this.onFrameChangeCallbacks.add(callback);
    }
  }

  notifyFrameChange() {
    if (!this.image || !this.image.frames) return;
    for (const cb of this.onFrameChangeCallbacks) {
      cb({
        current: this.currentFrameIndex + 1,
        total: this.image.frames.length,
        isPlaying: this.isAnimPlaying,
      });
    }
  }

  /**
   * Register state change callback
   * @param {function} callback 
   */
  onStateChange(callback) {
    if (typeof callback === 'function') {
      this.onStateChangeCallbacks.add(callback);
    }
  }

  onCanvasClick(callback) {
    if (typeof callback === 'function') {
      this.onCanvasClickCallbacks.add(callback);
    }
  }

  onCanvasDblClick(callback) {
    if (typeof callback === 'function') {
      this.onCanvasDblClickCallbacks.add(callback);
    }
  }

  notifyStateChange() {
    const zoomPercent = Math.round(this.scale * 100);
    const dims = this.getEffectiveDimensions();
    for (const cb of this.onStateChangeCallbacks) {
      cb({
        scale: this.scale,
        zoomPercent,
        width: dims.width,
        height: dims.height,
        rawWidth: this.image ? this.image.width : 0,
        rawHeight: this.image ? this.image.height : 0,
      });
    }
  }

  /**
   * Set active EditState
   * @param {EditState} state 
   * @param {boolean} [refit=false] 
   */
  setEditState(state, refit = false) {
    this.editState = state ? state.clone() : new EditState();
    if (this.image) {
      if (refit) {
        this.fitToWindow();
      } else {
        this.requestRender();
      }
    }
  }

  /**
   * Calculate effective visible image dimensions considering crop and 90/270 rotation
   * @returns {{ width: number, height: number, cropX: number, cropY: number, cropW: number, cropH: number, isRotated: boolean }}
   */
  getEffectiveDimensions() {
    if (!this.image || !this.image.width || !this.image.height) {
      return { width: 0, height: 0, cropX: 0, cropY: 0, cropW: 0, cropH: 0, isRotated: false };
    }
    const W = this.image.width;
    const H = this.image.height;
    const crop = this.editState.crop;

    const cropX = crop ? Math.round(crop.x * W) : 0;
    const cropY = crop ? Math.round(crop.y * H) : 0;
    const cropW = crop ? Math.round(crop.width * W) : W;
    const cropH = crop ? Math.round(crop.height * H) : H;

    const isRotated90or270 = this.editState.rotation === 90 || this.editState.rotation === 270;
    const effectiveWidth = isRotated90or270 ? cropH : cropW;
    const effectiveHeight = isRotated90or270 ? cropW : cropH;

    return {
      width: effectiveWidth,
      height: effectiveHeight,
      cropX,
      cropY,
      cropW,
      cropH,
      isRotated: isRotated90or270
    };
  }

  /**
   * Set color picker active mode
   * @param {boolean} enabled 
   */
  setColorPickerMode(enabled) {
    this.isColorPickerActive = Boolean(enabled);
    this.updateCursor();
  }

  /**
   * Register callback for color pick events
   * @param {function} callback 
   */
  onColorPick(callback) {
    this.onColorPickCallback = callback;
  }

  /**
   * Handle color pick pointer event
   * @param {PointerEvent|MouseEvent} e 
   */
  handleColorPick(e) {
    if (!this.image || !this.onColorPickCallback) return;
    const result = this.getPixelAt(e.clientX, e.clientY);
    if (result) {
      this.onColorPickCallback(result, e);
    }
  }

  /**
   * Sample pixel color at screen coordinates using inverse viewport & edit transformations
   * Accounts for zoom, pan, DPR, rotation, flip, crop, and straighten.
   * @param {number} screenX Client X
   * @param {number} screenY Client Y
   * @returns {{
   *   imageX: number,
   *   imageY: number,
   *   cssX: number,
   *   cssY: number,
   *   r: number,
   *   g: number,
   *   b: number,
   *   a: number,
   *   hex: string,
   *   rgb: string,
   *   rgba: string,
   *   hsl: string
   * } | null}
   */
  getPixelAt(screenX, screenY) {
    if (!this.image || !this.image.bitmap) return null;

    const rect = this.canvas.getBoundingClientRect();
    const cssX = screenX - rect.left;
    const cssY = screenY - rect.top;

    // 1. Inverse Viewport transform
    const x4 = (cssX - this.offsetX) / this.scale;
    const y4 = (cssY - this.offsetY) / this.scale;

    const { width: EW, height: EH, cropX, cropY, cropW, cropH } = this.getEffectiveDimensions();

    // Bounds check within visible frame
    if (x4 < 0 || x4 > EW || y4 < 0 || y4 > EH) {
      return null;
    }

    // 2. Subtract output frame center
    const x3 = x4 - EW / 2;
    const y3 = y4 - EH / 2;

    // 3. Inverse rotation + straighten
    const { rotation, flipX, flipY, straighten } = this.editState;
    const totalAngleRad = ((rotation + straighten) * Math.PI) / 180;
    const cosA = Math.cos(totalAngleRad);
    const sinA = Math.sin(totalAngleRad);

    const x2 = x3 * cosA + y3 * sinA;
    const y2 = -x3 * sinA + y3 * cosA;

    // 4. Bounds check within unrotated crop box
    if (x2 < -cropW / 2 || x2 > cropW / 2 || y2 < -cropH / 2 || y2 > cropH / 2) {
      return null;
    }

    // 5. Inverse flip
    const x1 = flipX ? -x2 : x2;
    const y1 = flipY ? -y2 : y2;

    // 6. Map to original image coordinates
    const CX = cropX + cropW / 2;
    const CY = cropY + cropH / 2;
    const imgX = x1 + CX;
    const imgY = y1 + CY;

    const pixelX = Math.floor(imgX);
    const pixelY = Math.floor(imgY);

    // Bounds check against raw decoded image dimensions
    if (pixelX < 0 || pixelX >= this.image.width || pixelY < 0 || pixelY >= this.image.height) {
      return null;
    }

    // Lazy create dedicated offscreen 1x1 canvas for hardware pixel extraction
    if (!this.pickerCanvas) {
      this.pickerCanvas = document.createElement('canvas');
      this.pickerCanvas.width = 1;
      this.pickerCanvas.height = 1;
      this.pickerCtx = this.pickerCanvas.getContext('2d', { willReadFrequently: true });
    }

    this.pickerCtx.clearRect(0, 0, 1, 1);
    this.pickerCtx.imageSmoothingEnabled = false;
    this.pickerCtx.drawImage(this.image.bitmap, pixelX, pixelY, 1, 1, 0, 0, 1, 1);
    const pixelData = this.pickerCtx.getImageData(0, 0, 1, 1).data;

    const r = pixelData[0];
    const g = pixelData[1];
    const b = pixelData[2];
    const a = pixelData[3];

    // Format hex #RRGGBB
    const hex = '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
    const rgb = `rgb(${r}, ${g}, ${b})`;
    const rgba = `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`;

    // Compute HSL
    const rNorm = r / 255;
    const gNorm = g / 255;
    const bNorm = b / 255;
    const max = Math.max(rNorm, gNorm, bNorm);
    const min = Math.min(rNorm, gNorm, bNorm);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
        case gNorm: h = (bNorm - rNorm) / d + 2; break;
        case bNorm: h = (rNorm - gNorm) / d + 4; break;
      }
      h /= 6;
    }

    const hsl = `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;

    return {
      imageX: pixelX,
      imageY: pixelY,
      cssX: Math.round(cssX),
      cssY: Math.round(cssY),
      r,
      g,
      b,
      a,
      hex,
      rgb,
      rgba,
      hsl
    };
  }

  /**
   * Sample pixel directly from main canvas backing-store buffer
   * @param {number} screenX 
   * @param {number} screenY 
   * @returns {{ r: number, g: number, b: number, a: number } | null}
   */
  getCanvasBackingPixelAt(screenX, screenY) {
    if (!this.image) return null;
    const rect = this.canvas.getBoundingClientRect();
    const cssX = screenX - rect.left;
    const cssY = screenY - rect.top;
    const canvasX = Math.floor(cssX * this.dpr);
    const canvasY = Math.floor(cssY * this.dpr);
    if (canvasX < 0 || canvasX >= this.canvas.width || canvasY < 0 || canvasY >= this.canvas.height) {
      return null;
    }
    const data = this.ctx.getImageData(canvasX, canvasY, 1, 1).data;
    return { r: data[0], g: data[1], b: data[2], a: data[3] };
  }

  /**
   * Forward coordinate mapping from source image pixels to screen CSS coordinates
   * @param {number} imgX 
   * @param {number} imgY 
   * @returns {{ x: number, y: number }}
   */
  imageToScreenPoint(imgX, imgY) {
    if (!this.image) return { x: 0, y: 0 };
    const { width: EW, height: EH, cropX, cropY, cropW, cropH } = this.getEffectiveDimensions();
    const { rotation, flipX, flipY, straighten } = this.editState;
    const CX = cropX + cropW / 2;
    const CY = cropY + cropH / 2;

    // 1. Relative to crop center
    let x1 = imgX - CX;
    let y1 = imgY - CY;

    // 2. Flip
    let x2 = flipX ? -x1 : x1;
    let y2 = flipY ? -y1 : y1;

    // 3. Rotation + straighten
    const totalAngleRad = ((rotation + straighten) * Math.PI) / 180;
    const cosA = Math.cos(totalAngleRad);
    const sinA = Math.sin(totalAngleRad);

    const x3 = x2 * cosA - y2 * sinA;
    const y3 = x2 * sinA + y2 * cosA;

    // 4. Output frame center
    const x4 = x3 + EW / 2;
    const y4 = y3 + EH / 2;

    // 5. Viewport transform
    const cssX = x4 * this.scale + this.offsetX;
    const cssY = y4 * this.scale + this.offsetY;

    return { x: cssX, y: cssY };
  }

  /**
   * Reverse coordinate mapping from screen CSS coordinates to source image pixels
   * @param {number} screenX 
   * @param {number} screenY 
   * @returns {{ x: number, y: number }}
   */
  screenToImagePoint(screenX, screenY) {
    if (!this.image) return { x: 0, y: 0 };
    const { width: EW, height: EH, cropX, cropY, cropW, cropH } = this.getEffectiveDimensions();
    const { rotation, flipX, flipY, straighten } = this.editState;
    const CX = cropX + cropW / 2;
    const CY = cropY + cropH / 2;

    // 1. Invert viewport transform
    const x4 = (screenX - this.offsetX) / this.scale;
    const y4 = (screenY - this.offsetY) / this.scale;

    // 2. Relative to output frame center
    const x3 = x4 - EW / 2;
    const y3 = y4 - EH / 2;

    // 3. Invert rotation + straighten
    const totalAngleRad = ((rotation + straighten) * Math.PI) / 180;
    const cosA = Math.cos(totalAngleRad);
    const sinA = Math.sin(totalAngleRad);

    const x2 = x3 * cosA + y3 * sinA;
    const y2 = -x3 * sinA + y3 * cosA;

    // 4. Invert flip
    const x1 = flipX ? -x2 : x2;
    const y1 = flipY ? -y2 : y2;

    // 5. Invert crop center
    const imgX = x1 + CX;
    const imgY = y1 + CY;

    return { x: imgX, y: imgY };
  }
}


