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
import { SmartGallery } from './components/smart-gallery.js';
import { SmartGalleryEngine } from './core/smart-gallery-engine.js';
import { SmartGalleryCache } from './core/smart-gallery-cache.js';
import { BestShotScorer } from './core/best-shot-scorer.js';
import { SIMILARITY_CONFIG } from './core/similarity-config.js';
import * as ImageHash from './core/image-hash.js';
import { LiveTextOverlay } from './components/live-text-overlay.js';
import { BatchConverterEngine } from './core/batch-converter-engine.js';
import { BatchDialog } from './components/batch-dialog.js';
import { MagicEraserEngine } from './core/magic-eraser-engine.js';
import { MagicEraser } from './components/magic-eraser.js';
import { LivePhoto } from './components/live-photo.js';
import { AnimatedPlayer } from './components/animated-player.js';
import { Slideshow } from './components/slideshow.js';
import { WinIntegrationDialog, applyToolbarSettings } from './components/win-integration-dialog.js';
import { CompressorDialog } from './components/compressor-dialog.js';
import { CutoutTool } from './components/cutout-tool.js';



document.addEventListener('DOMContentLoaded', async () => {
  const api = window.vunoAPI;

  // Apply user-customized toolbar layout immediately
  applyToolbarSettings();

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
  const hudMagicEraser = document.getElementById('hud-magic-eraser');
  const hudUndo = document.getElementById('hud-undo');
  const hudRedo = document.getElementById('hud-redo');
  const hudReset = document.getElementById('hud-reset');
  const hudSmartGallery = document.getElementById('hud-smart-gallery');
  const hudBatchConvert = document.getElementById('hud-batch-convert');
  const hudOcr = document.getElementById('hud-ocr');
  const hudSnip = document.getElementById('hud-snip');
  const hudSlideshow = document.getElementById('hud-slideshow');
  const hudSave = document.getElementById('hud-save');

  // Titlebar quick buttons & Welcome box buttons
  const btnQuickSnip = document.getElementById('btn-quick-snip');
  const btnQuickPaste = document.getElementById('btn-quick-paste');
  const btnQuickWinIntegration = document.getElementById('btn-quick-win-integration');
  const btnQuickPin = document.getElementById('btn-quick-pin');
  const btnQuickCompress = document.getElementById('btn-quick-compress');
  const btnQuickCutout = document.getElementById('btn-quick-cutout');
  const hudCutout = document.getElementById('hud-cutout');
  const hudCompress = document.getElementById('hud-compress');
  const hudPin = document.getElementById('hud-pin');
  const welcomeSnipBtn = document.getElementById('welcome-snip-btn');
  const welcomePasteBtn = document.getElementById('welcome-paste-btn');

  // Filmstrip container element
  const filmstripContainer = document.getElementById('filmstrip-container');

  // Metadata, Color Picker, Crop, Magic Eraser, Export, Batch, and Smart Gallery containers
  const metadataPanelContainer = document.getElementById('metadata-panel-container');
  const colorPickerContainer = document.getElementById('color-picker-container');
  const cropToolContainer = document.getElementById('crop-tool-container');
  const magicEraserContainer = document.getElementById('magic-eraser-container');
  const livePhotoContainer = document.getElementById('live-photo-container');
  const animatedFramesContainer = document.getElementById('animated-frames-container');
  const slideshowContainer = document.getElementById('slideshow-container');
  const winIntegrationContainer = document.getElementById('win-integration-container');
  const exportDialogContainer = document.getElementById('export-dialog-container');
  const batchDialogContainer = document.getElementById('batch-dialog-container');
  const smartGalleryContainer = document.getElementById('smart-gallery-container');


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

  // Toggle/hide bottom bars (HUD and Filmstrip) on empty canvas click so user can view full photo unobstructed
  let isHudManuallyHidden = false;

  function showBottomBars() {
    isHudManuallyHidden = false;
    if (hud) {
      hud.style.display = 'flex';
      hud.style.opacity = '1';
      hud.style.transform = 'translateX(-50%) translateY(0)';
    }
    if (filmstripContainer && galleryState && galleryState.files && galleryState.files.length > 1) {
      filmstrip.show();
      filmstripContainer.style.opacity = '1';
      filmstripContainer.style.transform = 'translateX(-50%) translateY(0)';
    }
  }

  function hideBottomBars() {
    isHudManuallyHidden = true;
    if (hud) {
      hud.style.display = 'none';
    }
    if (filmstripContainer) {
      filmstrip.hide();
    }
  }

  function toggleBottomBars() {
    const isCurrentlyVisible = (hud && hud.style.display !== 'none' && !isHudManuallyHidden) || (filmstripContainer && filmstrip.isVisible);
    if (isCurrentlyVisible) {
      hideBottomBars();
    } else {
      showBottomBars();
    }
  }

  let canvasClickTimer = null;
  viewport.onCanvasClick(() => {
    clearTimeout(canvasClickTimer);
    canvasClickTimer = setTimeout(() => {
      // Do not toggle if specialized modal tools are open
      if (cropTool?.isOpen || magicEraser?.isOpen || compressorDialog?.isOpen || cutoutTool?.isOpen) return;
      if (!viewport.image) return;

      toggleBottomBars();
    }, 200);
  });

  viewport.onCanvasDblClick(() => {
    // Cancel canvas click on double click (zoom fit/actual)
    clearTimeout(canvasClickTimer);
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

  // Initialize Smart Gallery & Duplicate Detection System
  const smartGallery = new SmartGallery(smartGalleryContainer, loader, (targetPath) => {
    displayImage(targetPath);
  });

  function toggleSmartGallery() {
    if (smartGallery.isOpen) {
      smartGallery.close();
    } else {
      const dir = galleryState?.directory || (galleryState?.current ? galleryState.current.dir : null);
      smartGallery.open(dir, galleryState?.files);
    }
    updateSmartGalleryHudState();
  }

  function updateSmartGalleryHudState() {
    if (hudSmartGallery) {
      hudSmartGallery.classList.toggle('active', smartGallery.isOpen);
    }
  }

  hudSmartGallery?.addEventListener('click', () => toggleSmartGallery());

  // Live Text / Windows Native OCR Overlay Engine
  const liveTextOverlay = new LiveTextOverlay({
    viewport,
    api,
    onToast: (msg) => showInfoToast(msg),
  });

  async function toggleOcr() {
    if (!galleryState || !galleryState.current) return;
    await liveTextOverlay.toggle(galleryState.current.path);
    updateOcrHudState();
  }

  function updateOcrHudState() {
    if (hudOcr) {
      hudOcr.classList.toggle('active', liveTextOverlay.isOpen);
    }
  }

  hudOcr?.addEventListener('click', () => toggleOcr());

  // Initialize Toplu Dönüştürücü / Batch Converter Engine & Dialog
  const batchDialog = new BatchDialog(batchDialogContainer, loader, ({ outputDir, stats }) => {
    lastSavedPath = outputDir;
    showSaveSuccessToast(outputDir);
    if (api && typeof api.refreshDirectory === 'function') {
      api.refreshDirectory();
    }
  });

  function toggleBatchConverter() {
    if (batchDialog.isOpen) {
      batchDialog.close();
    } else {
      const dir = galleryState?.directory || (galleryState?.current ? galleryState.current.dir : null);
      batchDialog.open(dir, galleryState?.files);
    }
    updateBatchHudState();
  }

  function updateBatchHudState() {
    if (hudBatchConvert) {
      hudBatchConvert.classList.toggle('active', batchDialog.isOpen);
    }
  }

  hudBatchConvert?.addEventListener('click', () => toggleBatchConverter());

  // Initialize On-Device AI Magic Eraser
  const inpaintHistoryMap = new Map();

  function getInpaintHistory(filePath) {
    if (!inpaintHistoryMap.has(filePath)) {
      inpaintHistoryMap.set(filePath, { past: [], future: [] });
    }
    return inpaintHistoryMap.get(filePath);
  }

  const magicEraser = new MagicEraser(magicEraserContainer, viewport, (newBitmap) => {
    if (!galleryState || !galleryState.current) return;
    const filePath = galleryState.current.path;
    const history = getInpaintHistory(filePath);

    if (viewport.image && viewport.image.bitmap) {
      history.past.push(viewport.image.bitmap);
    }
    history.future = [];

    const updatedImg = {
      ...viewport.image,
      bitmap: newBitmap,
      width: newBitmap.width,
      height: newBitmap.height,
    };

    cache.set(filePath, updatedImg, preloadManager.getProtectedPaths(), 'high');
    viewport.setImage(updatedImg, false, false);
    updateEditHudState();
    showInfoToast('Nesne başarıyla silindi (Geri almak için Ctrl+Z)');
  });

  function toggleMagicEraser() {
    if (magicEraser.isOpen) {
      magicEraser.close();
    } else {
      if (cropTool.isOpen) {
        cropTool.cancel();
      }
      magicEraser.open();
    }
    updateEraserHudState();
  }

  function updateEraserHudState() {
    if (hudMagicEraser) {
      hudMagicEraser.classList.toggle('active', magicEraser.isOpen);
    }
  }

  hudMagicEraser?.addEventListener('click', () => toggleMagicEraser());

  // Initialize Apple Live Photos
  const livePhoto = new LivePhoto(livePhotoContainer, api, viewport);

  // Initialize Animated GIF / WebP / APNG Frame Player
  async function handleExportCurrentFrame() {
    if (!viewport.image) return;
    try {
      const { width: EW, height: EH } = viewport.getEffectiveDimensions();
      const offscreen = document.createElement('canvas');
      offscreen.width = EW;
      offscreen.height = EH;
      const oCtx = offscreen.getContext('2d');
      const activeBmp = (viewport.image.frames && viewport.image.frames[viewport.currentFrameIndex])
        ? viewport.image.frames[viewport.currentFrameIndex].bitmap
        : viewport.image.bitmap;
      oCtx.drawImage(activeBmp, 0, 0, EW, EH);
      const dataUrl = offscreen.toDataURL('image/png');
      const base64Data = dataUrl.split(',')[1];
      const frameNum = (viewport.currentFrameIndex || 0) + 1;
      const defaultName = (galleryState?.current?.name || 'animasyon').replace(/\.[^/.]+$/, '') + `_kare_${frameNum}.png`;
      const saveRes = await api.showSaveDialog({
        title: 'Animasyon Karesini Kaydet',
        defaultPath: defaultName,
        filters: [{ name: 'PNG Görseli', extensions: ['png'] }]
      });
      if (!saveRes.canceled && saveRes.filePath) {
        await api.saveExportedFile({ targetPath: saveRes.filePath, base64Data });
        showSaveSuccessToast(saveRes.filePath);
      }
    } catch (err) {
      showError('Kare kaydedilemedi: ' + err.message);
    }
  }

  const animatedPlayer = new AnimatedPlayer(animatedFramesContainer, viewport, api, () => handleExportCurrentFrame());

  // Initialize Cinematic Slideshow & Ken Burns Presentation
  const slideshow = new Slideshow(
    slideshowContainer,
    loader,
    async (dir) => { await navigate(dir); },
    () => galleryState?.files || []
  );

  function toggleSlideshow() {
    if (compressorDialog.isOpen) {
        compressorDialog.hide();
        return;
      }
      if (cutoutTool.isOpen) {
        cutoutTool.hide();
        return;
      }
      if (slideshow.isOpen) {
      slideshow.close();
    } else {
      if (viewport.image) {
        slideshow.open(viewport.image, galleryState?.currentIndex || 0, galleryState?.total || 1);
      } else {
        showInfoToast('Slayt gösterisi için önce bir görsel açın');
      }
    }
    if (hudSlideshow) hudSlideshow.classList.toggle('active', slideshow.isOpen);
  }

  hudSlideshow?.addEventListener('click', () => toggleSlideshow());

  // Initialize Image Compressor Dialog
  const compressorDialogContainer = document.getElementById('compressor-dialog-container');
  const compressorDialog = new CompressorDialog(compressorDialogContainer, {
    onSave: async (info) => {
      if (!api || !info.blob) return;
      const res = await api.showSaveDialog({
        defaultPath: info.suggestedName,
        filters: [{ name: 'Görseller', extensions: [info.format === 'jpeg' ? 'jpg' : info.format] }]
      });
      if (res && res.filePath) {
        const reader = new FileReader();
        reader.onload = async () => {
          const saveRes = await api.saveExportedFile({
            filePath: res.filePath,
            dataUrl: reader.result,
            format: info.format
          });
          if (saveRes && saveRes.success) {
            showSaveSuccessToast(res.filePath);
            compressorDialog.hide();
          }
        };
        reader.readAsDataURL(info.blob);
      }
    },
    onCopy: async (dataUrl) => {
      if (api && dataUrl) {
        await api.writeClipboard(dataUrl);
        showSaveSuccessToast('Sıkıştırılmış Görsel Panoya Kopyalandı');
        compressorDialog.hide();
      }
    }
  });

  // Initialize Smart Subject Cutout Tool
  const cutoutToolContainer = document.getElementById('cutout-tool-container');
  const cutoutTool = new CutoutTool(cutoutToolContainer, {
    onSave: async (info) => {
      if (!api || !info.dataUrl) return;
      const res = await api.showSaveDialog({
        defaultPath: info.suggestedName,
        filters: [{ name: 'PNG Görsel (*.png)', extensions: ['png'] }]
      });
      if (res && res.filePath) {
        const saveRes = await api.saveExportedFile({
          filePath: res.filePath,
          dataUrl: info.dataUrl,
          format: 'png'
        });
        if (saveRes && saveRes.success) {
          showSaveSuccessToast(res.filePath);
          cutoutTool.hide();
        }
      }
    },
    onCopy: async (dataUrl) => {
      if (api && dataUrl) {
        await api.writeClipboard(dataUrl);
        showSaveSuccessToast('Saydam PNG Panoya Kopyalandı');
        cutoutTool.hide();
      }
    },
    onApply: async (dataUrl) => {
      try {
        const img = new Image();
        img.onload = async () => {
          const bitmap = await createImageBitmap(img);
          const updatedImg = {
            ...viewport.image,
            bitmap,
            width: bitmap.width,
            height: bitmap.height
          };
          if (galleryState && galleryState.current) {
            cache.set(galleryState.current.path, updatedImg, preloadManager.getProtectedPaths(), 'high');
          }
          viewport.setImage(updatedImg, false, false);
          showSaveSuccessToast('Saydam Konu Görünüme Uygulandı');
        };
        img.src = dataUrl;
      } catch (err) {
        console.error('Cutout apply error:', err);
      }
    }
  });

  // Pin Current View to Desktop
  async function pinCurrentToDesktop() {
    if (!viewport.image) {
      showInfoToast('İğnelemek için önce bir görsel açın');
      return;
    }
    try {
      let dataUrl = null;
      if (viewport.image.bitmap) {
        const off = document.createElement('canvas');
        off.width = viewport.image.width || 480;
        off.height = viewport.image.height || 360;
        const octx = off.getContext('2d');
        octx.drawImage(viewport.image.bitmap, 0, 0);
        dataUrl = off.toDataURL('image/png');
      } else if (viewport.image.src) {
        dataUrl = viewport.image.src;
      }

      if (dataUrl && api && typeof api.pinImage === 'function') {
        const title = galleryState?.current?.name || 'Referans';
        const w = viewport.image.width || 480;
        const h = viewport.image.height || 360;
        await api.pinImage({
          dataUrl,
          filePath: galleryState?.current?.path || null,
          title,
          width: w,
          height: h
        });
        showSaveSuccessToast('Görsel Masaüstüne İğnelendi 📌');
      }
    } catch (e) {
      console.error('Pin error:', e);
    }
  }

  // Wire new titlebar & HUD buttons
  btnQuickPin?.addEventListener('click', () => pinCurrentToDesktop());

  function triggerCompress() {
    if (viewport.image) {
      const helperImg = new Image();
      helperImg.onload = () => compressorDialog.show(helperImg, galleryState?.current);
      if (viewport.image.bitmap) {
        const off = document.createElement('canvas');
        off.width = viewport.image.width;
        off.height = viewport.image.height;
        off.getContext('2d').drawImage(viewport.image.bitmap, 0, 0);
        helperImg.src = off.toDataURL();
      } else {
        helperImg.src = viewport.image.src;
      }
    } else {
      showInfoToast('Sıkıştırmak için önce bir görsel açın');
    }
  }

  function triggerCutout() {
    if (viewport.image) {
      const helperImg = new Image();
      helperImg.onload = () => cutoutTool.show(helperImg);
      if (viewport.image.bitmap) {
        const off = document.createElement('canvas');
        off.width = viewport.image.width;
        off.height = viewport.image.height;
        off.getContext('2d').drawImage(viewport.image.bitmap, 0, 0);
        helperImg.src = off.toDataURL();
      } else {
        helperImg.src = viewport.image.src;
      }
    } else {
      showInfoToast('Konuyu ayıklamak için önce bir görsel açın');
    }
  }

  btnQuickCompress?.addEventListener('click', triggerCompress);
  btnQuickCutout?.addEventListener('click', triggerCutout);
  hudPin?.addEventListener('click', () => pinCurrentToDesktop());
  hudCompress?.addEventListener('click', triggerCompress);
  hudCutout?.addEventListener('click', triggerCutout);

  // Initialize Windows 11/12 Integration Modal Dialog
  const winIntegration = new WinIntegrationDialog(winIntegrationContainer, api, (msg) => showInfoToast(msg));
  btnQuickWinIntegration?.addEventListener('click', () => winIntegration.open());

  // Screen Snipping Tool & Clipboard Monitor Engine
  async function triggerScreenSnip() {
    if (!api || typeof api.captureScreen !== 'function') return;
    try {
      await api.captureScreen();
    } catch (err) {
      showError('Ekran kesici başlatılamadı: ' + err.message);
    }
  }

  if (api && typeof api.onSnipReceived === 'function') {
    api.onSnipReceived(async (result) => {
      if (!result || !result.dataUrl) return;
      try {
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = result.dataUrl;
        });
        const bitmap = await createImageBitmap(img);

        const snipData = {
          bitmap,
          width: bitmap.width,
          height: bitmap.height,
          path: `clipboard://snip_${Date.now()}`,
          name: `Ekran Kesiti (${bitmap.width}×${bitmap.height})`,
          format: 'png',
          ext: '.png',
        };

        if (welcomeBox) welcomeBox.style.display = 'none';
        if (liveTextOverlay && liveTextOverlay.isOpen) {
          liveTextOverlay.close();
        }
        cache.set(snipData.path, snipData, [], 'high');
        viewport.setImage(snipData, true, false);

        if (windowTitle) windowTitle.textContent = 'Vuno Vision';
        document.title = `${snipData.name} - Vuno Vision`;
        if (filePill) filePill.style.display = 'flex';
        if (pillName) pillName.textContent = snipData.name;
        if (pillDims) pillDims.textContent = `${bitmap.width} × ${bitmap.height}`;
        if (pillPos) pillPos.textContent = 'Kesit';

        showInfoToast('Ekran kesiti Vuno Vision\'a aktarıldı ve panoya kopyalandı!');
      } catch (err) {
        showError('Görsel aktarma hatası: ' + err.message);
      }
    });

    api.onSnipCopied?.(() => {
      showInfoToast('Seçilen alan panoya kopyalandı! (Ctrl+V ile dilediğiniz yere yapıştırabilirsiniz)');
    });

    api.onSnipUploaded?.((url) => {
      showInfoToast(`☁️ Ekran alıntısı yüklendi!\nLink panoya kopyalandı: ${url}`);
    });
  }

  async function triggerPasteFromClipboard() {
    if (!api || typeof api.readClipboard !== 'function') return;
    try {
      const res = await api.readClipboard();
      if (!res || !res.hasImage) {
        showInfoToast('Panoda kopyalanmış bir görsel veya dosya bulunamadı.');
        return;
      }

      // 1. If user copied a file from Windows Explorer or Desktop
      if (res.isFilePath && res.filePath) {
        const openRes = await api.openFile(res.filePath);
        if (openRes && openRes.success) {
          showInfoToast('Kopyalanan görsel açıldı: ' + (res.filePath.split(/[\\/]/).pop()));
          return;
        }
      }

      // 2. If user copied raw bitmap image from browser or snipping tool
      if (res.dataUrl) {
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = res.dataUrl;
        });
        const bitmap = await createImageBitmap(img);

        const pasteData = {
          bitmap,
          width: bitmap.width,
          height: bitmap.height,
          path: `clipboard://paste_${Date.now()}`,
          name: `Pano Görseli (${bitmap.width}×${bitmap.height})`,
          format: 'png',
          ext: '.png',
        };

        if (welcomeBox) welcomeBox.style.display = 'none';
        cache.set(pasteData.path, pasteData, [], 'high');
        viewport.setImage(pasteData, true, false);

        if (windowTitle) windowTitle.textContent = 'Vuno Vision';
        document.title = `${pasteData.name} - Vuno Vision`;
        if (filePill) filePill.style.display = 'flex';
        if (pillName) pillName.textContent = pasteData.name;
        if (pillDims) pillDims.textContent = `${bitmap.width} × ${bitmap.height}`;
        if (pillPos) pillPos.textContent = 'Pano';

        showInfoToast('Görsel panodan yapıştırıldı! (Kapatmak için ESC)');
      }
    } catch (err) {
      showError('Pano okuma hatası: ' + err.message);
    }
  }

  async function copyCurrentToClipboard() {
    if (!viewport.image || !api || typeof api.writeClipboard !== 'function') return;
    try {
      const { width: EW, height: EH, cropX, cropY, cropW, cropH } = viewport.getEffectiveDimensions();
      const { rotation, flipX, flipY, straighten } = viewport.editState;
      const offscreen = document.createElement('canvas');
      offscreen.width = EW;
      offscreen.height = EH;
      const oCtx = offscreen.getContext('2d');

      oCtx.save();
      oCtx.translate(EW / 2, EH / 2);
      const totalAngleRad = ((rotation + straighten) * Math.PI) / 180;
      if (totalAngleRad !== 0) oCtx.rotate(totalAngleRad);
      if (flipX || flipY) oCtx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      const CX = cropX + cropW / 2;
      const CY = cropY + cropH / 2;
      oCtx.drawImage(viewport.image.bitmap, -CX, -CY);
      oCtx.restore();

      const dataUrl = offscreen.toDataURL('image/png');
      const res = await api.writeClipboard(dataUrl);
      if (res && res.success) {
        showInfoToast('Görsel panoya kopyalandı! (Dilediğiniz yere yapıştırabilirsiniz)');
      }
    } catch (err) {
      showError('Panoya kopyalama hatası: ' + err.message);
    }
  }

  hudSnip?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerScreenSnip();
  });
  btnQuickSnip?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerScreenSnip();
  });
  welcomeSnipBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerScreenSnip();
  });

  btnQuickPaste?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerPasteFromClipboard();
  });
  welcomePasteBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerPasteFromClipboard();
  });

  const hudUpload = document.getElementById('hud-upload');
  hudUpload?.addEventListener('click', async () => {
    if (!viewport.image) {
      showInfoToast('Yüklemek için önce bir görsel açın.');
      return;
    }
    showInfoToast('☁️ Görsel yükleniyor...');
    try {
      const { width: EW, height: EH, cropX, cropY, cropW, cropH } = viewport.getEffectiveDimensions();
      const { rotation, flipX, flipY, straighten } = viewport.editState;
      const offscreen = document.createElement('canvas');
      offscreen.width = EW;
      offscreen.height = EH;
      const oCtx = offscreen.getContext('2d');

      oCtx.save();
      oCtx.translate(EW / 2, EH / 2);
      const totalAngleRad = ((rotation + straighten) * Math.PI) / 180;
      if (totalAngleRad !== 0) oCtx.rotate(totalAngleRad);
      if (flipX || flipY) oCtx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      const CX = cropX + cropW / 2;
      const CY = cropY + cropH / 2;
      oCtx.drawImage(viewport.image.bitmap, -CX, -CY);
      oCtx.restore();

      const dataUrl = offscreen.toDataURL('image/png');
      const filename = (viewport.image.name || 'vuno_upload').replace(/\.[^/.]+$/, '') + '.png';
      const res = await api.uploadImage(dataUrl, filename);
      if (res && res.success) {
        showInfoToast(`☁️ Görsel başarıyla yüklendi!\nLink panoya kopyalandı:\n${res.url}`);
      } else {
        showError('Yükleme hatası: ' + (res?.error || 'Bilinmeyen hata'));
      }
    } catch (err) {
      showError('Görsel yüklenemedi: ' + err.message);
    }
  });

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
  window.__VUNO_MAGIC_ERASER__ = magicEraser;
  window.__VUNO_MAGIC_ERASER_ENGINE__ = MagicEraserEngine;
  window.__VUNO_EXPORT_ENGINE__ = ExportEngine;
  window.__VUNO_EXPORT_DIALOG__ = exportDialog;
  window.__VUNO_BATCH_DIALOG__ = batchDialog;
  window.__VUNO_BATCH_ENGINE__ = BatchConverterEngine;
  window.__VUNO_EDIT_STATE_CLASS__ = EditState;
  window.__VUNO_EDIT_HISTORY_CLASS__ = EditHistory;
  window.__VUNO_SMART_GALLERY__ = smartGallery;
  window.__VUNO_SMART_GALLERY_ENGINE__ = SmartGalleryEngine;
  window.__VUNO_SMART_GALLERY_CACHE__ = SmartGalleryCache;
  window.__VUNO_BEST_SHOT_SCORER__ = BestShotScorer;
  window.__VUNO_SIMILARITY_CONFIG__ = SIMILARITY_CONFIG;
  window.__VUNO_IMAGE_HASH__ = ImageHash;
  window.__VUNO_LIVE_TEXT__ = liveTextOverlay;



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

  function showInfoToast(msg) {
    if (saveToast && saveToastText) {
      saveToastText.textContent = msg;
      if (saveToastReveal) saveToastReveal.style.display = 'none';
      saveToast.classList.add('visible');
      setTimeout(() => {
        saveToast.classList.remove('visible');
      }, 3500);
    } else {
      showError(msg);
    }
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
    if (viewport.image && viewport.image.path === targetPath) {
      return; // Already displaying this image!
    }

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

      // Snap fit without lerp/zoom animation from previous image
      viewport.setImage(imageData, true, false);

      // Restore per-file non-destructive edit state
      const fileEditState = editManager.getState(targetPath);
      viewport.setEditState(fileEditState, false);
      updateEditHudState();

      updateHeaderPill(imageData);
      updateTelemetry(imageData, isCacheHit, decodeTimeMs, reqId);

      // Auto-refresh Live Text if currently active
      if (liveTextOverlay.isOpen) {
        liveTextOverlay.scan(targetPath);
      }

      // Check Apple Live Photo companion video
      livePhoto.check(targetPath);

      // Check Animated format player (GIF/WebP/APNG)
      animatedPlayer.check(imageData.format || targetPath.split('.').pop(), imageData);

      // If slideshow is running, update active slide
      if (slideshow.isOpen) {
        slideshow.setImage(imageData, galleryState?.currentIndex, galleryState?.total);
      }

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

    if (windowTitle) windowTitle.textContent = 'Vuno Vision';
    document.title = `${current.name} - Vuno Vision`;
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
      dbgDecodeTime.textContent = isHit ? '0.0 ms (Önbellek)' : `${decodeMs} ms ${imageData.isHeic ? '(Worker)' : (imageData.isRaw ? '(RAW)' : '(Native)')}`;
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

    // Restore bottom bars (HUD & Filmstrip) on photo navigation
    showBottomBars();

    // Only rebuild filmstrip track if the file list or folder actually changed
    const isNewGallery = !galleryState || 
      galleryState.folderPath !== state.folderPath || 
      (galleryState.files?.length !== state.files?.length);

    galleryState = state;

    // Load active image in main viewport
    displayImage(state.current.path);

    // Update predictive preloader
    preloadManager.update(state.files, state.currentIndex);

    // Update Filmstrip carousel without unnecessary DOM wipes
    if (state.files && state.files.length > 1) {
      filmstrip.show();
      if (isNewGallery) {
        filmstrip.setFiles(state.files, state.currentIndex);
      } else {
        filmstrip.setActiveIndex(state.currentIndex);
      }
    } else {
      filmstrip.hide();
    }
  }

  // Navigation controller with race guard
  let isNavigating = false;
  async function navigate(direction) {
    if (!api || isNavigating) return;
    isNavigating = true;
    try {
      const updated = await api.navigate(direction);
      if (updated) {
        handleGalleryUpdate(updated);
      }
    } catch (err) {
      showError(err.message);
    } finally {
      isNavigating = false;
    }
  }

  // Stop HUD pointerdown and dblclick events from reaching viewport canvas
  hud?.addEventListener('pointerdown', (e) => e.stopPropagation());
  hud?.addEventListener('dblclick', (e) => e.stopPropagation());

  // Wire navigation buttons
  hudPrev?.addEventListener('click', (e) => {
    e.stopPropagation();
    navigate('prev');
  });
  hudNext?.addEventListener('click', (e) => {
    e.stopPropagation();
    navigate('next');
  });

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
    const inpaintHist = inpaintHistoryMap.get(filePath);

    if (inpaintHist && inpaintHist.past.length > 0) {
      inpaintHist.future.unshift(viewport.image.bitmap);
      const prevBitmap = inpaintHist.past.pop();
      const revertedImg = {
        ...viewport.image,
        bitmap: prevBitmap,
        width: prevBitmap.width,
        height: prevBitmap.height,
      };
      cache.set(filePath, revertedImg, preloadManager.getProtectedPaths(), 'high');
      viewport.setImage(revertedImg, false, false);
      updateEditHudState();
      showInfoToast('Silme işlemi geri alındı');
      return;
    }

    const undone = editManager.undo(filePath);
    if (undone) {
      viewport.setEditState(undone, true);
      updateEditHudState();
    }
  }

  function handleRedo() {
    if (!galleryState || !galleryState.current) return;
    const filePath = galleryState.current.path;
    const inpaintHist = inpaintHistoryMap.get(filePath);

    if (inpaintHist && inpaintHist.future.length > 0) {
      inpaintHist.past.push(viewport.image.bitmap);
      const nextBitmap = inpaintHist.future.shift();
      const redoneImg = {
        ...viewport.image,
        bitmap: nextBitmap,
        width: nextBitmap.width,
        height: nextBitmap.height,
      };
      cache.set(filePath, redoneImg, preloadManager.getProtectedPaths(), 'high');
      viewport.setImage(redoneImg, false, false);
      updateEditHudState();
      showInfoToast('Silme işlemi yinelendi');
      return;
    }

    const redone = editManager.redo(filePath);
    if (redone) {
      viewport.setEditState(redone, true);
      updateEditHudState();
    }
  }

  function handleReset() {
    if (!galleryState || !galleryState.current) return;
    const filePath = galleryState.current.path;
    const inpaintHist = inpaintHistoryMap.get(filePath);

    if (inpaintHist && inpaintHist.past.length > 0) {
      const origBitmap = inpaintHist.past[0];
      inpaintHist.future = [];
      inpaintHist.past = [];
      const restoredImg = {
        ...viewport.image,
        bitmap: origBitmap,
        width: origBitmap.width,
        height: origBitmap.height,
      };
      cache.set(filePath, restoredImg, preloadManager.getProtectedPaths(), 'high');
      viewport.setImage(restoredImg, false, false);
    }

    const resetState = editManager.reset(filePath);
    viewport.setEditState(resetState, true);
    updateEditHudState();
  }

  function toggleCropTool() {
    if (cropTool.isOpen) {
      cropTool.cancel();
      updateEditHudState();
    } else {
      if (magicEraser.isOpen) {
        magicEraser.close();
      }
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
      if (hudMagicEraser) hudMagicEraser.classList.remove('active');
      return;
    }
    const filePath = galleryState.current.path;
    const history = editManager.getHistory(filePath);
    const inpaintHist = inpaintHistoryMap.get(filePath) || { past: [], future: [] };

    if (hudUndo) hudUndo.disabled = !history.canUndo() && inpaintHist.past.length === 0;
    if (hudRedo) hudRedo.disabled = !history.canRedo() && inpaintHist.future.length === 0;
    if (hudReset) hudReset.disabled = !editManager.hasEdits(filePath) && inpaintHist.past.length === 0;
    if (hudCrop) {
      if (cropTool.isOpen) {
        hudCrop.classList.add('active');
      } else {
        hudCrop.classList.remove('active');
      }
    }
    if (hudMagicEraser) {
      hudMagicEraser.classList.toggle('active', magicEraser.isOpen);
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
    const isInputFocused = document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA');

    if (!isInputFocused && ['ArrowRight', 'ArrowLeft', 'Space'].includes(e.code)) {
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
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      // Ctrl+P = Pin to Desktop
      e.preventDefault();
      pinCurrentToDesktop();
    } else if (e.key.toLowerCase() === 'k') {
      // K = Toggle Subject Cutout
      e.preventDefault();
      btnQuickCutout?.click();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
      // Ctrl+Shift+C = Toggle Image Compressor
      e.preventDefault();
      btnQuickCompress?.click();
    } else if (e.key.toLowerCase() === 'c') {
      e.preventDefault();
      toggleCropTool();
    } else if (e.key.toLowerCase() === 'e') {
      // E = Toggle AI Magic Eraser
      e.preventDefault();
      toggleMagicEraser();
    } else if (e.key === 'Enter') {
      if (cropTool.isOpen) {
        e.preventDefault();
        cropTool.apply();
      } else if (magicEraser.isOpen) {
        e.preventDefault();
        magicEraser.applyInpaint();
      }
    } else if (magicEraser.isOpen && (e.key === '[' || e.key === ']')) {
      e.preventDefault();
      if (e.key === '[') {
        magicEraser.brushSize = Math.max(8, magicEraser.brushSize - 5);
      } else {
        magicEraser.brushSize = Math.min(140, magicEraser.brushSize + 5);
      }
      if (magicEraser.sizeSlider) magicEraser.sizeSlider.value = magicEraser.brushSize;
      if (magicEraser.sizeVal) magicEraser.sizeVal.textContent = `${magicEraser.brushSize}px`;
      magicEraser.updateReticle();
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
    } else if (e.key.toLowerCase() === 'b') {
      // B = Toggle Batch Converter
      e.preventDefault();
      toggleBatchConverter();
    } else if (e.key.toLowerCase() === 'g') {
      // G = Toggle Smart Gallery
      e.preventDefault();
      toggleSmartGallery();
    } else if (e.key.toLowerCase() === 'o') {
      // O = Toggle Live Text / OCR
      e.preventDefault();
      toggleOcr();
    } else if (e.key === 'PrintScreen' || e.key === 'Insert' || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's')) {
      // Snipping Tool / Screen Capture (Insert, PrtScn or Ctrl+Shift+S)
      e.preventDefault();
      triggerScreenSnip();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !isInputFocused) {
      // Paste image from clipboard (Ctrl+V)
      e.preventDefault();
      triggerPasteFromClipboard();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !isInputFocused) {
      // Copy current image/crop to clipboard (Ctrl+C)
      e.preventDefault();
      copyCurrentToClipboard();
    } else if (e.key === 'F5' || (!e.ctrlKey && !e.metaKey && e.shiftKey && e.key.toLowerCase() === 's')) {
      // F5 / Shift+S = Toggle Cinematic Slideshow
      e.preventDefault();
      toggleSlideshow();
    } else if (e.key === 'Escape') {
      // ESC = Dismiss Live Text / Magic Eraser / Batch Dialog / Cancel Export / Dismiss Comparison View / Dismiss Smart Gallery / Cancel Crop / Dismiss Color Picker / Close Metadata / Close Slideshow / Close Win Integration
      if (slideshow.isOpen) {
        slideshow.close();
        if (hudSlideshow) hudSlideshow.classList.remove('active');
        return;
      }
      if (winIntegration.isOpen) {
        winIntegration.close();
        return;
      }
      if (animatedPlayer.isOpen) {
        animatedPlayer.close();
        return;
      }
      if (liveTextOverlay.isOpen) {
        liveTextOverlay.close();
        updateOcrHudState();
        return;
      }
      if (magicEraser.isOpen) {
        magicEraser.close();
        updateEraserHudState();
        return;
      }
      if (batchDialog.isOpen) {
        batchDialog.close();
        updateBatchHudState();
        return;
      }
      if (smartGallery.comparisonView.isOpen) {
        smartGallery.comparisonView.close();
        return;
      }
      if (smartGallery.isOpen) {
        smartGallery.close();
        updateSmartGalleryHudState();
        return;
      }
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
        return;
      }
      if (metadataPanel.isVisible) {
        metadataPanel.hide();
        updateInfoHudState();
        return;
      }
      // If a clipboard image is open, close/clear it and return to welcome screen!
      if (viewport.image && viewport.image.path && viewport.image.path.startsWith('clipboard://')) {
        viewport.setImage(null);
        galleryState = null;
        if (welcomeBox) welcomeBox.style.display = 'flex';
        if (filePill) filePill.style.display = 'none';
        if (windowTitle) windowTitle.textContent = 'Vuno Vision';
        showInfoToast('Pano görseli kapatıldı.');
        return;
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

  // Welcome box & browse button click to pick a file
  const welcomeBrowseBtn = document.getElementById('welcome-browse-btn');
  const triggerOpenDialog = async () => {
    if (api && typeof api.showOpenDialog === 'function') {
      const res = await api.showOpenDialog();
      if (res && !res.success && res.error) {
        showError(res.error);
      }
    }
  };

  welcomeBox?.addEventListener('click', (e) => {
    if (e.target.closest('.welcome-actions') || e.target.closest('button')) return;
    triggerOpenDialog();
  });
  welcomeBrowseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerOpenDialog();
  });

  // Auto-hide HUD and Filmstrip on idle mouse movement
  let mouseIdleTimer = null;
  window.addEventListener('mousemove', () => {
    if (isHudManuallyHidden) return;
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
      if (galleryState && !isHudManuallyHidden) {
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
