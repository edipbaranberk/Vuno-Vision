/**
 * Vuno Vision - Renderer Main Orchestrator
 * Step 6: Virtualized Filmstrip Navigation, Isolated Thumbnail Cache, and Smooth Auto-Scroll
 */

import { CanvasViewport } from './core/viewport.js';
import { ImageLoader } from './core/image-loader.js';
import { ImageCache } from './core/image-cache.js';
import { PreloadManager } from './core/preload-manager.js';
import { ThumbnailCache } from './core/thumbnail-cache.js';
import { ThumbnailLoader } from './core/thumbnail-loader.js';
import { Filmstrip } from './components/filmstrip.js';
import { MetadataReader } from './core/metadata-reader.js';
import { MetadataPanel } from './components/metadata-panel.js';
import { ColorPicker } from './components/color-picker.js';
import { EditState, EditHistory, EditStateManager } from './core/edit-state.js';
import { CropTool } from './components/crop-tool.js';
import { ExportEngine } from './core/export-engine.js';
import { ExportDialog } from './components/export-dialog.js';

document.addEventListener('DOMContentLoaded', async () => {
  const api = window.vunoAPI;

  // Viewport DOM elements
  const viewportContainer = document.getElementById('viewport-container');
  const canvas = document.getElementById('viewport-canvas');
  const welcomeBox = document.getElementById('welcome-box');

  // Loading overlay elements (150ms debounce)
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingText = document.getElementById('loading-text');

  // Titlebar & Pill elements
  const btnMin = document.getElementById('btn-minimize');
  const btnMax = document.getElementById('btn-maximize');
  const btnClose = document.getElementById('btn-close');
  const iconMax = document.getElementById('icon-maximize');
  const windowTitle = document.getElementById('window-title');
  const filePill = document.getElementById('file-pill');
  const pillName = document.getElementById('pill-name');
  const pillDims = document.getElementById('pill-dims');
  const pillPos = document.getElementById('pill-pos');

  // Floating HUD elements
  const hud = document.getElementById('floating-hud');
  const hudPrev = document.getElementById('hud-prev');
  const hudNext = document.getElementById('hud-next');
  const hudZoomIn = document.getElementById('hud-zoom-in');
  const hudZoomOut = document.getElementById('hud-zoom-out');
  const hudFit = document.getElementById('hud-fit');
  const hudActual = document.getElementById('hud-actual');
  const hudZoomLevel = document.getElementById('hud-zoom-level');
  const hudFilmstripToggle = document.getElementById('hud-filmstrip-toggle');
  const hudColorPicker = document.getElementById('hud-color-picker');
  const hudInfo = document.getElementById('hud-info');
  const hudRotateLeft = document.getElementById('hud-rotate-left');
  const hudRotateRight = document.getElementById('hud-rotate-right');
  const hudFlipH = document.getElementById('hud-flip-h');
  const hudFlipV = document.getElementById('hud-flip-v');
  const hudCrop = document.getElementById('hud-crop');
  const hudUndo = document.getElementById('hud-undo');
  const hudRedo = document.getElementById('hud-redo');
  const hudReset = document.getElementById('hud-reset');
  const hudSave = document.getElementById('hud-save');

  // Filmstrip container element
  const filmstripContainer = document.getElementById('filmstrip-container');

  // Metadata, Color Picker, Crop, and Export containers
  const metadataPanelContainer = document.getElementById('metadata-panel-container');
  const colorPickerContainer = document.getElementById('color-picker-container');
  const cropToolContainer = document.getElementById('crop-tool-container');
  const exportDialogContainer = document.getElementById('export-dialog-container');

  // Drag & Drop / Toast / Save Toast
  const dropOverlay = document.getElementById('drop-overlay');
  const toastError = document.getElementById('toast-error');
  const toastDesc = document.getElementById('toast-desc');
  const toastClose = document.getElementById('toast-close');
  const saveToast = document.getElementById('save-toast');
  const saveToastText = document.getElementById('save-toast-text');
  const saveToastReveal = document.getElementById('save-toast-reveal');
  const saveToastClose = document.getElementById('save-toast-close');

  // Debug & Telemetry HUD elements
  const debugHud = document.getElementById('debug-hud');
  const dbgFps = document.getElementById('dbg-fps');
  const dbgFmt = document.getElementById('dbg-fmt');
  const dbgRes = document.getElementById('dbg-res');
  const dbgDecodeTime = document.getElementById('dbg-decode-time');
  const dbgCacheStatus = document.getElementById('dbg-cache-status');
  const dbgMemDecoded = document.getElementById('dbg-mem-decoded');
  const dbgCache = document.getElementById('dbg-cache');
  const dbgThumbCache = document.getElementById('dbg-thumb-cache');
  const dbgReqId = document.getElementById('dbg-req-id');
  const dbgZoom = document.getElementById('dbg-zoom');
  const dbgPos = document.getElementById('dbg-pos');

  // Initialize Core Engines
  const cache = new ImageCache(8, 450 * 1024 * 1024); // Main full-res image cache
  const loader = new ImageLoader();
  const preloadManager = new PreloadManager(loader, cache);
  const viewport = new CanvasViewport(canvas, viewportContainer);

  // Initialize Isolated Thumbnail Engine
  const thumbCache = new ThumbnailCache(120, 35 * 1024 * 1024); // Max 120 thumbnails / 35 MB
  const thumbLoader = new ThumbnailLoader(thumbCache, loader, cache);
  const filmstrip = new Filmstrip(filmstripContainer, thumbLoader, (selectedIndex) => {
    navigate(selectedIndex);
  });

  // Initialize Metadata & EXIF Reader and Panel
  const metadataReader = new MetadataReader();
  const metadataPanel = new MetadataPanel(metadataPanelContainer);

  // Initialize Minimalist Color Picker
  const colorPicker = new ColorPicker(colorPickerContainer, viewport);

  // Initialize Non-destructive Edit State Manager & Crop Tool
  const editManager = new EditStateManager();
  const cropTool = new CropTool(cropToolContainer, viewport);

  // Initialize Non-destructive Export & Save As Engine
  let lastSavedPath = null;
  let saveToastTimer = null;

  function showSaveSuccessToast(filePath) {
    if (!saveToast || !filePath) return;
    const fileName = filePath.split(/[\\/]/).pop();
    if (saveToastText) saveToastText.textContent = `Kaydedildi: ${fileName}`;
    saveToast.style.display = 'flex';
    requestAnimationFrame(() => saveToast.classList.add('show'));

    clearTimeout(saveToastTimer);
    saveToastTimer = setTimeout(() => {
      saveToast.classList.remove('show');
      setTimeout(() => {
        if (saveToast) saveToast.style.display = 'none';
      }, 250);
    }, 6000);
  }

  saveToastReveal?.addEventListener('click', () => {
    if (lastSavedPath && api && typeof api.showItemInFolder === 'function') {
      api.showItemInFolder(lastSavedPath);
    }
  });

  saveToastClose?.addEventListener('click', () => {
    clearTimeout(saveToastTimer);
    saveToast?.classList.remove('show');
    setTimeout(() => {
      if (saveToast) saveToast.style.display = 'none';
    }, 200);
  });

  const exportDialog = new ExportDialog(exportDialogContainer, viewport, (exportInfo) => {
    lastSavedPath = exportInfo.savedPath;
    showSaveSuccessToast(exportInfo.savedPath);
    // Refresh directory so newly exported file appears in gallery/filmstrip
    if (api && typeof api.refreshDirectory === 'function') {
      api.refreshDirectory();
    }
  });

  function triggerExport() {
    if (!viewport.image) return;
    if (cropTool.isOpen) {
      cropTool.apply();
      updateEditHudState();
    }
    exportDialog.open();
  }

  hudSave?.addEventListener('click', () => triggerExport());

  // Expose core engines for testability
  window.__VUNO_LOADER__ = loader;
  window.__VUNO_VIEWPORT__ = viewport;
  window.__VUNO_CACHE__ = cache;
  window.__VUNO_PRELOADER__ = preloadManager;
  window.__VUNO_THUMB_CACHE__ = thumbCache;
  window.__VUNO_THUMB_LOADER__ = thumbLoader;
  window.__VUNO_FILMSTRIP__ = filmstrip;
  window.__VUNO_METADATA_READER__ = metadataReader;
  window.__VUNO_METADATA_PANEL__ = metadataPanel;
  window.__VUNO_COLOR_PICKER__ = colorPicker;
  window.__VUNO_EDIT_MANAGER__ = editManager;
  window.__VUNO_CROP_TOOL__ = cropTool;
  window.__VUNO_EXPORT_ENGINE__ = ExportEngine;
  window.__VUNO_EXPORT_DIALOG__ = exportDialog;
  window.__VUNO_EDIT_STATE_CLASS__ = EditState;
  window.__VUNO_EDIT_HISTORY_CLASS__ = EditHistory;

  // Active gallery & race protection state
  let galleryState = null;
  let activeLoadId = 0;
  let isDebugVisible = false;

  // Window controls setup
  if (api) {
    btnMin?.addEventListener('click', () => api.minimize());
    btnMax?.addEventListener('click', async () => {
      const isMax = await api.maximize();
      updateMaximizeIcon(isMax);
    });
    btnClose?.addEventListener('click', () => api.close());

    api.onWindowStateChange((isMax) => {
      updateMaximizeIcon(isMax);
    });
  }

  function updateMaximizeIcon(isMaximized) {
    if (!iconMax) return;
    if (isMaximized) {
      iconMax.innerHTML = `
        <rect x="3" y="1" width="7" height="7" rx="1" fill="none" stroke="currentColor"/>
        <rect x="1" y="3" width="7" height="7" rx="1" fill="none" stroke="currentColor"/>
      `;
      btnMax.title = "Aşağı Geri Getir";
    } else {
      iconMax.innerHTML = `<rect x="2" y="2" width="8" height="8" rx="1"/>`;
      btnMax.title = "Ekranı Kapla";
    }
  }

  // Toast notification
  let toastTimer = null;
  function showError(msg) {
    if (!toastError || !toastDesc) return;
    toastDesc.textContent = msg || 'Görsel açılamadı.';
    toastError.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastError.classList.remove('visible');
    }, 4000);
  }

  toastClose?.addEventListener('click', () => {
    toastError?.classList.remove('visible');
  });

  // 150ms Debounced Loading Spinner Management
  let loadingDebounceTimer = null;
  let isLoadingActive = false;

  function startLoading(msg) {
    isLoadingActive = true;
    clearTimeout(loadingDebounceTimer);
    loadingDebounceTimer = setTimeout(() => {
      if (isLoadingActive && loadingOverlay) {
        loadingOverlay.style.display = 'flex';
        if (loadingText) loadingText.textContent = msg || 'Yükleniyor...';
      }
    }, 150);
  }

  function stopLoading() {
    isLoadingActive = false;
    clearTimeout(loadingDebounceTimer);
    if (loadingOverlay) {
      loadingOverlay.style.display = 'none';
    }
  }

  // Viewport zoom level sync to HUD & Debug
  viewport.onStateChange(({ zoomPercent, width, height }) => {
    if (hudZoomLevel) hudZoomLevel.textContent = `${zoomPercent}%`;
    if (dbgZoom) dbgZoom.textContent = `${zoomPercent}%`;
    if (dbgRes && width && height) dbgRes.textContent = `${width} × ${height}`;
  });

  /**
   * Display an image in the Viewport with race protection and decode telemetry
   * @param {string} targetPath 
   */
  async function displayImage(targetPath) {
    const reqId = ++activeLoadId;
    const t0 = performance.now();
    let isCacheHit = false;

    if (dbgReqId) dbgReqId.textContent = `#${reqId}`;

    try {
      let imageData = cache.get(targetPath);

      if (imageData) {
        isCacheHit = true;
      } else {
        startLoading(targetPath.toLowerCase().endsWith('.heic') ? 'HEIC çözülüyor...' : 'Yükleniyor...');
        imageData = await loader.load(targetPath);
      }

      const decodeTimeMs = (performance.now() - t0).toFixed(1);

      if (reqId !== activeLoadId) return;

      stopLoading();

      if (!imageData || !imageData.bitmap) {
        throw new Error('Görsel çözülemedi veya boş.');
      }

      if (welcomeBox) welcomeBox.style.display = 'none';

      const protectedPaths = preloadManager.getProtectedPaths();
      cache.set(targetPath, imageData, protectedPaths, 'high');

      viewport.setImage(imageData, true, true);

      // Restore per-file non-destructive edit state
      const fileEditState = editManager.getState(targetPath);
      viewport.setEditState(fileEditState, false);
      updateEditHudState();

      updateHeaderPill(imageData);
      updateTelemetry(imageData, isCacheHit, decodeTimeMs, reqId);

      // Async background EXIF & metadata extraction (never blocks viewport rendering)
      metadataReader.readMetadata(targetPath, galleryState?.current, { width: imageData.width, height: imageData.height })
        .then(meta => {
          if (meta && galleryState?.current?.path === targetPath) {
            metadataPanel.setMetadata(meta);
          }
        })
        .catch(() => {});

    } catch (err) {
      if (reqId === activeLoadId) {
        stopLoading();
        showError(err.message || 'Görsel yüklenirken hata oluştu.');
      }
    }
  }

  function updateHeaderPill(imageData) {
    if (!galleryState || !galleryState.current) return;
    const { current, currentIndex, total } = galleryState;

    if (windowTitle) windowTitle.textContent = `${current.name} - Vuno Vision`;
    if (filePill) filePill.style.display = 'flex';
    if (pillName) pillName.textContent = current.name;
    if (pillDims) pillDims.textContent = imageData?.width ? `${imageData.width} × ${imageData.height}` : current.ext.toUpperCase();
    if (pillPos) pillPos.textContent = `${currentIndex + 1} / ${total}`;

    if (dbgPos) dbgPos.textContent = `${currentIndex + 1} / ${total}`;
  }

  function updateTelemetry(imageData, isHit, decodeMs, reqId) {
    if (!galleryState || !galleryState.current) return;
    const ext = galleryState.current.ext.toUpperCase().replace('.', '');

    if (dbgFmt) dbgFmt.textContent = ext;
    if (dbgRes) dbgRes.textContent = `${imageData.width} × ${imageData.height}`;
    if (dbgDecodeTime) {
      dbgDecodeTime.textContent = isHit ? '0.0 ms (Önbellek)' : `${decodeMs} ms ${imageData.isHeic ? '(Worker)' : '(Native)'}`;
    }
    if (dbgCacheStatus) {
      dbgCacheStatus.textContent = isHit ? 'HIT (Hazır)' : 'MISS (Decode edildi)';
    }

    const bytes = (imageData.width || 0) * (imageData.height || 0) * 4;
    const memMB = (bytes / (1024 * 1024)).toFixed(1);
    if (dbgMemDecoded) dbgMemDecoded.textContent = `${memMB} MB`;

    const cacheStats = cache.getStats();
    if (dbgCache) dbgCache.textContent = `${cacheStats.count} öğe (${cacheStats.totalMemoryMB} / 450 MB)`;

    const thumbStats = thumbCache.getStats();
    if (dbgThumbCache) dbgThumbCache.textContent = `${thumbStats.count} öğe (${thumbStats.totalMemoryMB} / 35 MB)`;

    if (dbgReqId) dbgReqId.textContent = `#${reqId}`;
  }

  // Handle file opened / gallery state updates
  function handleGalleryUpdate(state) {
    if (!state || !state.current) return;
    galleryState = state;

    // Load active image in main viewport
    displayImage(state.current.path);

    // Update predictive preloader
    preloadManager.update(state.files, state.currentIndex);

    // Update Filmstrip carousel
    if (state.files && state.files.length > 1) {
      filmstrip.show();
      filmstrip.setFiles(state.files, state.currentIndex);
    } else {
      filmstrip.hide();
    }
  }

  // Navigation controller
  async function navigate(direction) {
    if (!api) return;
    try {
      const updated = await api.navigate(direction);
      if (updated) {
        galleryState = updated;
        displayImage(updated.current.path);
        preloadManager.update(updated.files, updated.currentIndex);
        filmstrip.setActiveIndex(updated.currentIndex);
      }
    } catch (err) {
      showError(err.message);
    }
  }

  // Wire navigation buttons
  hudPrev?.addEventListener('click', () => navigate('prev'));
  hudNext?.addEventListener('click', () => navigate('next'));

  // Wire zoom buttons
  hudZoomIn?.addEventListener('click', () => viewport.stepZoom(1.2));
  hudZoomOut?.addEventListener('click', () => viewport.stepZoom(1 / 1.2));
  hudFit?.addEventListener('click', () => viewport.fitToWindow());
  hudActual?.addEventListener('click', () => viewport.actualSize());

  // Wire Filmstrip toggle button
  hudFilmstripToggle?.addEventListener('click', () => {
    filmstrip.toggle();
  });

  // Wire Color Picker and Info HUD buttons
  hudColorPicker?.addEventListener('click', () => {
    colorPicker.toggle();
    updatePickerHudState();
  });

  hudInfo?.addEventListener('click', () => {
    metadataPanel.toggle();
    updateInfoHudState();
  });

  // Edit Operations Controller
  function applyEdit(mutator) {
    if (!galleryState || !galleryState.current) return;
    const filePath = galleryState.current.path;
    const nextState = editManager.getState(filePath).clone();
    mutator(nextState);
    editManager.updateState(filePath, nextState);
    viewport.setEditState(nextState, true);
    updateEditHudState();
  }

  function handleUndo() {
    if (!galleryState || !galleryState.current) return;
    const filePath = galleryState.current.path;
    const undone = editManager.undo(filePath);
    if (undone) {
      viewport.setEditState(undone, true);
      updateEditHudState();
    }
  }

  function handleRedo() {
    if (!galleryState || !galleryState.current) return;
    const filePath = galleryState.current.path;
    const redone = editManager.redo(filePath);
    if (redone) {
      viewport.setEditState(redone, true);
      updateEditHudState();
    }
  }

  function handleReset() {
    if (!galleryState || !galleryState.current) return;
    const filePath = galleryState.current.path;
    const resetState = editManager.reset(filePath);
    viewport.setEditState(resetState, true);
    updateEditHudState();
  }

  function toggleCropTool() {
    if (cropTool.isOpen) {
      cropTool.cancel();
      updateEditHudState();
    } else {
      cropTool.open((committedState) => {
        if (!galleryState || !galleryState.current) return;
        const filePath = galleryState.current.path;
        editManager.updateState(filePath, committedState);
        viewport.setEditState(committedState, true);
        updateEditHudState();
      }, () => {
        updateEditHudState();
      });
      updateEditHudState();
    }
  }

  function updateEditHudState() {
    if (!galleryState || !galleryState.current) {
      if (hudUndo) hudUndo.disabled = true;
      if (hudRedo) hudRedo.disabled = true;
      if (hudReset) hudReset.disabled = true;
      if (hudCrop) hudCrop.classList.remove('active');
      return;
    }
    const filePath = galleryState.current.path;
    const history = editManager.getHistory(filePath);
    if (hudUndo) hudUndo.disabled = !history.canUndo();
    if (hudRedo) hudRedo.disabled = !history.canRedo();
    if (hudReset) hudReset.disabled = !editManager.hasEdits(filePath);
    if (hudCrop) {
      if (cropTool.isOpen) {
        hudCrop.classList.add('active');
      } else {
        hudCrop.classList.remove('active');
      }
    }
  }

  // Wire Edit HUD buttons
  hudRotateLeft?.addEventListener('click', () => applyEdit(s => s.rotateLeft()));
  hudRotateRight?.addEventListener('click', () => applyEdit(s => s.rotateRight()));
  hudFlipH?.addEventListener('click', () => applyEdit(s => s.toggleFlipX()));
  hudFlipV?.addEventListener('click', () => applyEdit(s => s.toggleFlipY()));
  hudCrop?.addEventListener('click', () => toggleCropTool());
  hudUndo?.addEventListener('click', () => handleUndo());
  hudRedo?.addEventListener('click', () => handleRedo());
  hudReset?.addEventListener('click', () => handleReset());

  function updatePickerHudState() {
    if (!hudColorPicker) return;
    if (colorPicker.isActive) {
      hudColorPicker.classList.add('active');
    } else {
      hudColorPicker.classList.remove('active');
    }
  }

  function updateInfoHudState() {
    if (!hudInfo) return;
    if (metadataPanel.isVisible) {
      hudInfo.classList.add('active');
    } else {
      hudInfo.classList.remove('active');
    }
  }

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (['ArrowRight', 'ArrowLeft', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) {
        handleRedo();
      } else {
        handleUndo();
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
    } else if (e.key === 'ArrowRight' || e.key === 'Right') {
      navigate('next');
    } else if (e.key === 'ArrowLeft' || e.key === 'Left') {
      navigate('prev');
    } else if (e.key === '0') {
      viewport.fitToWindow();
    } else if (e.key === '1') {
      viewport.actualSize();
    } else if (e.key === '+' || e.key === '=') {
      viewport.stepZoom(1.2);
    } else if (e.key === '-' || e.key === '_') {
      viewport.stepZoom(1 / 1.2);
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      if (e.shiftKey) {
        applyEdit(s => s.rotateLeft());
      } else {
        applyEdit(s => s.rotateRight());
      }
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      if (e.shiftKey) {
        applyEdit(s => s.toggleFlipY());
      } else {
        applyEdit(s => s.toggleFlipX());
      }
    } else if (e.key.toLowerCase() === 'c') {
      e.preventDefault();
      toggleCropTool();
    } else if (e.key === 'Enter' && cropTool.isOpen) {
      e.preventDefault();
      cropTool.apply();
    } else if (e.key.toLowerCase() === 't') {
      // T = Toggle Filmstrip
      filmstrip.toggle();
    } else if (e.key.toLowerCase() === 'p') {
      // P = Toggle Color Picker
      colorPicker.toggle();
      updatePickerHudState();
    } else if (e.key.toLowerCase() === 'i') {
      // I = Toggle Metadata / EXIF Panel
      metadataPanel.toggle();
      updateInfoHudState();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      // Ctrl+S / Ctrl+Shift+S = Save As / Export
      e.preventDefault();
      triggerExport();
    } else if (e.key === 'Escape') {
      // ESC = Cancel Export / Cancel Crop / Dismiss Color Picker / Close Metadata
      if (exportDialog.isOpen) {
        exportDialog.close();
        return;
      }
      if (cropTool.isOpen) {
        cropTool.cancel();
        updateEditHudState();
        return;
      }
      if (colorPicker.isActive) {
        colorPicker.disable();
        updatePickerHudState();
      }
      if (metadataPanel.isVisible) {
        metadataPanel.hide();
        updateInfoHudState();
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      // Toggle Debug HUD
      e.preventDefault();
      isDebugVisible = !isDebugVisible;
      if (debugHud) debugHud.style.display = isDebugVisible ? 'flex' : 'none';
    }
  });

  // Drag & Drop Handling
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropOverlay?.classList.add('active');
  });

  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight) {
      dropOverlay?.classList.remove('active');
    }
  });

  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropOverlay?.classList.remove('active');

    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      let filePath = '';
      if (api && typeof api.getPathForFile === 'function') {
        filePath = api.getPathForFile(droppedFile);
      }
      if (!filePath && droppedFile.path) {
        filePath = droppedFile.path;
      }

      if (filePath && api) {
        const res = await api.openFile(filePath);
        if (!res.success && res.error) {
          showError(res.error);
        }
      }
    }
  });

  // Welcome box click to pick a file
  welcomeBox?.addEventListener('click', async () => {
    if (api && typeof api.showOpenDialog === 'function') {
      const res = await api.showOpenDialog();
      if (res && !res.success && res.error) {
        showError(res.error);
      }
    }
  });

  // Auto-hide HUD and Filmstrip on idle mouse movement
  let mouseIdleTimer = null;
  window.addEventListener('mousemove', () => {
    if (hud) {
      hud.style.opacity = '1';
      hud.style.transform = 'translateX(-50%) translateY(0)';
    }
    if (filmstripContainer && filmstrip.isVisible) {
      filmstripContainer.style.opacity = '1';
      filmstripContainer.style.transform = 'translateX(-50%) translateY(0)';
    }
    clearTimeout(mouseIdleTimer);
    mouseIdleTimer = setTimeout(() => {
      if (galleryState) {
        if (hud) {
          hud.style.opacity = '0.15';
          hud.style.transform = 'translateX(-50%) translateY(8px)';
        }
        if (filmstripContainer && filmstrip.isVisible) {
          filmstripContainer.style.opacity = '0.15';
          filmstripContainer.style.transform = 'translateX(-50%) translateY(8px)';
        }
      }
    }, 2800);
  });

  // Telemetry & FPS Monitor Loop
  let frameCount = 0;
  let lastTime = performance.now();

  function fpsLoop() {
    frameCount++;
    const now = performance.now();
    if (now - lastTime >= 1000) {
      const fps = Math.round((frameCount * 1000) / (now - lastTime));
      if (dbgFps) dbgFps.textContent = fps;
      frameCount = 0;
      lastTime = now;

      if (isDebugVisible) {
        const stats = cache.getStats();
        if (dbgCache) dbgCache.textContent = `${stats.count} öğe (${stats.totalMemoryMB} / 450 MB)`;
        const thumbStats = thumbCache.getStats();
        if (dbgThumbCache) dbgThumbCache.textContent = `${thumbStats.count} öğe (${thumbStats.totalMemoryMB} / 35 MB)`;
      }
    }
    requestAnimationFrame(fpsLoop);
  }
  requestAnimationFrame(fpsLoop);

  // Wire IPC listeners
  if (api) {
    api.onFileOpened((data) => {
      handleGalleryUpdate(data);
    });

    api.onError((err) => {
      showError(err.message || String(err));
    });

    try {
      const initial = await api.getInitialState();
      if (initial) {
        handleGalleryUpdate(initial);
      }
    } catch (e) {
      console.error('Failed to get initial state:', e);
    }
  }
});
