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
import { VideoPreview } from './components/video-preview.js';
import { Slideshow } from './components/slideshow.js';
import { WinIntegrationDialog, applyToolbarSettings } from './components/win-integration-dialog.js';
import { t, applyShell, onLanguageChange, localizeError } from './core/i18n.js';
import { CompressorDialog } from './components/compressor-dialog.js';
import { QuickAnnotate } from './components/quick-annotate.js';
import { CommandPalette } from './components/command-palette.js';
import { redactSensitiveInfo } from './core/privacy-redactor.js';
import { smartUpscale2x } from './core/smart-upscale.js';
import { isAiPackReady, runAiCutout, runAiFaceRestore } from './core/ai-runtime.js';
import { AiPreviewDialog } from './components/ai-preview-dialog.js';
import { autoEnhanceImage } from './core/auto-enhance.js';
import { scanBarcodes } from './core/qr-scanner.js';
import { DocumentScannerDialog } from './components/document-scanner.js';
import { CollageDialog } from './components/collage-dialog.js';
import { SmartSearchDialog } from './components/smart-search-dialog.js';
import { FavoritesDialog } from './components/favorites-dialog.js';
import { SplitCompareDialog } from './components/split-compare-dialog.js';
import { WatermarkDialog } from './components/watermark-dialog.js';
import { SocialFrameDialog } from './components/social-frame-dialog.js';
import { ContextMenu } from './components/context-menu.js';



document.addEventListener('DOMContentLoaded', async () => {
  applyShell();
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
  const btnFileInfoPill = document.getElementById('btn-file-info-pill');
  const pillName = document.getElementById('pill-name');
  const pillDims = document.getElementById('pill-dims');
  const pillPos = document.getElementById('pill-pos');

  btnFileInfoPill?.addEventListener('click', (e) => {
    e.stopPropagation();
    filePill?.classList.toggle('expanded');
  });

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
  const videoPreviewContainer = document.getElementById('video-preview-container');
  const slideshowContainer = document.getElementById('slideshow-container');
  const winIntegrationContainer = document.getElementById('win-integration-container');
  const exportDialogContainer = document.getElementById('export-dialog-container');
  const batchDialogContainer = document.getElementById('batch-dialog-container');
  const smartGalleryContainer = document.getElementById('smart-gallery-container');
  const quickAnnotateContainer = document.getElementById('quick-annotate-container');
  const commandPaletteContainer = document.getElementById('command-palette-container');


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
  let missingSyncTimer = null;
  function noteMissingFile() {
    if (!api || typeof api.syncGallery !== 'function') return;
    clearTimeout(missingSyncTimer);
    missingSyncTimer = setTimeout(() => {
      api.syncGallery();
    }, 150);
  }

  function isMissingFileError(err) {
    const message = String(err?.message || '');
    return err?.code === 'ENOENT'
      || /Dosya bulunamadı/i.test(message)
      || /\(404[:\s]/i.test(message)
      || /Thumbnail okunamadı:\s*404/i.test(message);
  }

  const filmstrip = new Filmstrip(filmstripContainer, thumbLoader, (selectedIndex) => {
    navigate(selectedIndex);
  }, () => {
    noteMissingFile();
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
      if (cropTool?.isOpen || magicEraser?.isOpen || compressorDialog?.isOpen) return;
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
    const looksLikePath = /[\\/]/.test(filePath);
    const fileName = looksLikePath ? filePath.split(/[\\/]/).pop() : filePath;
    if (saveToastText) {
      saveToastText.textContent = looksLikePath ? t('toast.saved', { name: fileName }) : filePath;
    }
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
      showInfoToast(t('msg.erased'));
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
      showError(t('msg.frameSaveFailed', { message: err.message }));
    }
  }

  const animatedPlayer = new AnimatedPlayer(animatedFramesContainer, viewport, api, () => handleExportCurrentFrame());

  // Initialize Lightweight Video Preview & Vuno Media Player Bridge
  const videoPreview = new VideoPreview(videoPreviewContainer, viewport, api, {
    onNavigate: (dir) => navigate(dir),
    onCaptureFrame: async (blob) => {
      try {
        const reader = new FileReader();
        const dataUrl = await new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        const base64Data = String(dataUrl).split(',')[1];
        const defaultName = (galleryState?.current?.name || 'video').replace(/\.[^/.]+$/, '') + '_kare.png';
        const saveRes = await api.showSaveDialog({
          title: 'Video Karesini Kaydet',
          defaultPath: defaultName,
          filters: [{ name: 'PNG Görseli', extensions: ['png'] }],
        });
        if (!saveRes.canceled && saveRes.filePath) {
          await api.saveExportedFile({ targetPath: saveRes.filePath, base64Data });
          showSaveSuccessToast(saveRes.filePath);
        }
      } catch (err) {
        showError(t('msg.frameSaveFailed', { message: err.message }));
      }
    },
    onToast: (msg) => showInfoToast(msg),
  });

  // Initialize Quick Annotate Overlay (2026+ Direct In-Viewer Markup)
  const quickAnnotate = new QuickAnnotate(quickAnnotateContainer, viewport, api, {
    onToast: (msg) => showInfoToast(msg),
  });

  async function handleCleanCopy() {
    if (!viewport.image?.bitmap || !api?.writeClipboardImage) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    const off = document.createElement('canvas');
    off.width = viewport.image.width;
    off.height = viewport.image.height;
    off.getContext('2d').drawImage(viewport.image.bitmap, 0, 0, off.width, off.height);
    await api.writeClipboardImage(off.toDataURL('image/png'));
    showInfoToast(t('privacy.cleanCopied'));
  }

  const aiPreview = new AiPreviewDialog();

  function bitmapToPreviewUrl(bitmap, width, height) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    c.getContext('2d').drawImage(bitmap, 0, 0, width, height);
    return c.toDataURL('image/png');
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function savePngDataUrl(dataUrl, suffix, title) {
    const base64Data = String(dataUrl).split(',')[1];
    const origName = galleryState?.current?.name || 'image';
    const defaultName = origName.replace(/\.[^/.]+$/, '') + suffix;
    const saveRes = await api.showSaveDialog({
      title,
      defaultPath: defaultName,
      format: 'png',
      filters: [{ name: 'PNG Görseli', extensions: ['png'] }],
    });
    if (!saveRes.canceled && saveRes.filePath) {
      const writeRes = await api.saveExportedFile({ filePath: saveRes.filePath, base64Data, format: 'png' });
      if (!writeRes?.success) throw new Error(writeRes?.error || 'Dosya kaydedilemedi.');
      showSaveSuccessToast(writeRes.savedPath || saveRes.filePath);
    }
  }

  async function handlePrivacyRedact() {
    if (!viewport.image?.bitmap || !galleryState?.current?.path) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    try {
      aiPreview.showLoading({
        title: t('cmd.privacy.title'),
        subtitle: t('privacy.scanning'),
        detail: t('privacy.scanning'),
      });
      aiPreview.setProgress(35, t('privacy.scanning'));
      const res = await redactSensitiveInfo({
        filePath: galleryState.current.path,
        bitmap: viewport.image.bitmap,
        width: viewport.image.width,
        height: viewport.image.height,
        api,
      });
      aiPreview.close();
      if (!res || res.count === 0) {
        showInfoToast(t('privacy.noneHint'));
        return;
      }
      const beforeSrc = bitmapToPreviewUrl(viewport.image.bitmap, viewport.image.width, viewport.image.height);
      aiPreview.showResult({
        title: t('cmd.privacy.title'),
        subtitle: t('privacy.doneSub', { count: res.count }),
        beforeSrc,
        afterSrc: res.dataUrl,
        onCopy: async () => {
          if (api?.writeClipboardImage) {
            await api.writeClipboardImage(res.dataUrl);
            showInfoToast(t('privacy.redacted', { count: res.count }));
          }
        },
        onSave: async () => {
          await savePngDataUrl(res.dataUrl, '_redacted.png', t('aip.save'));
        },
      });
    } catch (err) {
      aiPreview.close();
      showError(err.message);
    }
  }

  async function handleSmartUpscale() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    try {
      const useAi = await isAiPackReady();
      aiPreview.showLoading({
        title: t('cmd.upscale.title'),
        subtitle: `${viewport.image.width} × ${viewport.image.height} → ${viewport.image.width * 2} × ${viewport.image.height * 2}`,
        detail: useAi ? t('upscale.aiDetail') : t('upscale.localDetail'),
      });
      const result = await smartUpscale2x(viewport.image, (pct) => {
        aiPreview.setProgress(pct, t('aip.processingPct', { pct }));
      });
      aiPreview.setProgress(100, t('aip.previewPrep'));
      const dataUrl = await blobToDataUrl(result.blob);
      const beforeSrc = bitmapToPreviewUrl(viewport.image.bitmap, viewport.image.width, viewport.image.height);
      aiPreview.showResult({
        title: result.aiPowered ? t('upscale.aiTitle') : t('cmd.upscale.title'),
        subtitle: `${viewport.image.width} × ${viewport.image.height} → ${result.width} × ${result.height}`,
        beforeSrc,
        afterSrc: dataUrl,
        onCopy: async () => {
          if (api?.writeClipboardImage) {
            await api.writeClipboardImage(dataUrl);
            showInfoToast(t('upscale.copied'));
          }
        },
        onSave: async () => {
          await savePngDataUrl(dataUrl, '_2x.png', t('aip.save'));
        },
      });
    } catch (err) {
      aiPreview.close();
      showError(err.message);
    }
  }

  async function handleAiCutout() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    if (!(await isAiPackReady())) {
      showInfoToast(t('ai.needPackCutout'));
      return;
    }
    try {
      aiPreview.showLoading({
        title: t('ai.cutoutTitle'),
        subtitle: `${viewport.image.width} × ${viewport.image.height}`,
        detail: t('ai.cutoutDetail'),
      });
      aiPreview.setProgress(25, t('ai.cutoutDetail'));
      await new Promise((r) => requestAnimationFrame(r));
      const outCanvas = await runAiCutout(viewport.image.bitmap);
      aiPreview.setProgress(90, t('aip.previewPrep'));
      const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error(t('ex.failed'));
      const dataUrl = await blobToDataUrl(blob);
      const beforeSrc = bitmapToPreviewUrl(viewport.image.bitmap, viewport.image.width, viewport.image.height);
      aiPreview.showResult({
        title: t('ai.cutoutTitle'),
        subtitle: t('ai.cutoutDoneSub', { w: viewport.image.width, h: viewport.image.height }),
        beforeSrc,
        afterSrc: dataUrl,
        checkerboard: true,
        onCopy: async () => {
          if (api?.writeClipboardImage) {
            await api.writeClipboardImage(dataUrl);
            showInfoToast(t('ai.cutoutCopied'));
          }
        },
        onSave: async () => {
          await savePngDataUrl(dataUrl, '_nobg.png', t('aip.save'));
        },
      });
    } catch (err) {
      aiPreview.close();
      showError(err.message);
    }
  }

  async function handleAiFaceRestore() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    if (!(await isAiPackReady())) {
      showInfoToast(t('ai.needPackFace'));
      return;
    }
    const beforeSrc = bitmapToPreviewUrl(viewport.image.bitmap, viewport.image.width, viewport.image.height);
    aiPreview.showRegionPicker({
      title: t('cmd.aiFace.title'),
      subtitle: t('ai.facePickerSub'),
      imageSrc: beforeSrc,
      onConfirm: async (region) => {
        try {
          aiPreview.showLoading({
            title: t('cmd.aiFace.title'),
            subtitle: `${viewport.image.width} × ${viewport.image.height}`,
            detail: t('ai.faceDetail'),
          });
          aiPreview.setProgress(30, t('ai.faceDetail'));
          await new Promise((r) => requestAnimationFrame(r));
          const outCanvas = await runAiFaceRestore(viewport.image.bitmap, region);
          aiPreview.setProgress(92, t('aip.previewPrep'));
          const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
          if (!blob) throw new Error(t('ex.failed'));
          const dataUrl = await blobToDataUrl(blob);
          aiPreview.showResult({
            title: t('cmd.aiFace.title'),
            subtitle: t('ai.faceDoneSub', { w: viewport.image.width, h: viewport.image.height }),
            beforeSrc,
            afterSrc: dataUrl,
            onCopy: async () => {
              if (api?.writeClipboardImage) {
                await api.writeClipboardImage(dataUrl);
                showInfoToast(t('ai.faceCopied'));
              }
            },
            onSave: async () => {
              await savePngDataUrl(dataUrl, '_restored.png', t('aip.save'));
            },
          });
        } catch (err) {
          aiPreview.close();
          showError(err.message);
        }
      },
    });
  }

  const documentScanner = new DocumentScannerDialog();
  const collageDialog = new CollageDialog(api, loader, (msg) => showInfoToast(msg));
  const smartSearchDialog = new SmartSearchDialog(api, (filePath) => displayImage(filePath));
  const favoritesDialog = new FavoritesDialog(api, (filePath) => displayImage(filePath), (msg) => showInfoToast(msg));
  const splitCompareDialog = new SplitCompareDialog(api, loader);
  const watermarkDialog = new WatermarkDialog(api, (d, s, ttl) => savePngDataUrl(d, s, ttl), (msg) => showInfoToast(msg));
  const socialFrameDialog = new SocialFrameDialog(api, (d, s, ttl) => savePngDataUrl(d, s, ttl), (msg) => showInfoToast(msg));
  const contextMenu = new ContextMenu();

  // Right-click menu on Filmstrip thumbnails
  filmstripContainer?.addEventListener('contextmenu', (e) => {
    const itemEl = e.target.closest('.filmstrip-item');
    if (!itemEl || !galleryState?.files) return;
    const idx = Number(itemEl.dataset.index);
    const file = galleryState.files[idx];
    if (!file || !file.path) return;

    e.preventDefault();
    e.stopPropagation();

    const isFav = favoritesDialog.has(file.path);
    const canCompare = Boolean(viewport.image?.bitmap && !file.isVideo && galleryState?.current?.path !== file.path);

    contextMenu.open(e.clientX, e.clientY, [
      {
        icon: isFav ? '★' : '⭐',
        label: t('cmd.favToggle.title'),
        action: () => {
          const res = favoritesDialog.toggle(file.path);
          showInfoToast(res.added ? t('fav.added', { count: res.count }) : t('fav.removed', { count: res.count }));
        },
      },
      {
        icon: '⇆',
        label: t('ctx.compareWithCurrent'),
        disabled: !canCompare,
        action: () => splitCompareDialog.open(viewport.image, file.path),
      },
      {
        icon: '🧩',
        label: t('ctx.addCollage'),
        disabled: Boolean(file.isVideo),
        action: () => {
          const list = [];
          if (galleryState?.current?.path && !galleryState.current.isVideo) list.push(galleryState.current.path);
          if (!list.includes(file.path)) list.push(file.path);
          collageDialog.open(list);
        },
      },
      { type: 'sep' },
      {
        icon: '📂',
        label: t('ctx.showFolder'),
        action: () => api?.showItemInFolder?.(file.path),
      },
      {
        icon: '🗑️',
        label: t('ctx.trash'),
        danger: true,
        action: async () => {
          if (!api?.trashFile) return;
          const res = await api.trashFile(file.path);
          if (res?.success) {
            showInfoToast(t('ctx.trashed'));
            const synced = await api.syncGallery?.();
            if (synced) handleGalleryUpdate(synced);
          } else {
            showError(res?.error || t('sg.trashFailed'));
          }
        },
      },
    ]);
  });

  // Right-click menu on Main Photo Canvas
  viewportContainer?.addEventListener('contextmenu', (e) => {
    if (!viewport.image?.bitmap) return;
    if (cropTool.isOpen || magicEraser.isOpen || quickAnnotate.isOpen || videoPreview.isOpen) return;
    if (e.target.closest('.filmstrip-container') || e.target.closest('.floating-hud')) return;

    e.preventDefault();
    e.stopPropagation();

    const curPath = galleryState?.current?.path;
    const isFav = curPath ? favoritesDialog.has(curPath) : false;

    contextMenu.open(e.clientX, e.clientY, [
      { icon: '📋', label: t('ctx.copy'), shortcut: 'Ctrl+C', action: () => copyCurrentToClipboard() },
      { icon: '🧹', label: t('meta.cleanCopy'), action: () => handleCleanCopy() },
      { icon: isFav ? '★' : '⭐', label: t('cmd.favToggle.title'), shortcut: 'Ctrl+D', action: () => handleFavoriteToggle() },
      { icon: '📌', label: t('ctx.pin'), shortcut: 'Ctrl+P', action: () => pinCurrentToDesktop() },
      { type: 'sep' },
      { icon: '✏️', label: t('cmd.annotate.title'), action: () => quickAnnotate.open() },
      { icon: '🌟', label: t('cmd.enhance.title'), action: () => handleAutoEnhance() },
      { icon: '✨', label: t('cmd.upscale.title'), action: () => handleSmartUpscale() },
      { icon: '🪄', label: t('cmd.aiCutout.title'), action: () => handleAiCutout() },
      { icon: '👤', label: t('cmd.aiFace.title'), action: () => handleAiFaceRestore() },
      { icon: '✍️', label: t('cmd.watermark.title'), action: () => handleWatermarkOpen() },
      { icon: '🖼️', label: t('cmd.socialFrame.title'), action: () => handleSocialFrameOpen() },
      { icon: '📱', label: t('cmd.qr.title'), action: () => handleQrScan() },
      { icon: '📄', label: t('cmd.docScan.title'), action: () => handleDocumentScan() },
      { type: 'sep' },
      { icon: '🔍', label: t('ctx.allCmds'), shortcut: 'Ctrl+K', action: () => commandPalette.toggle() },
      ...(curPath ? [{ icon: '📂', label: t('ctx.showFolder'), action: () => api?.showItemInFolder?.(curPath) }] : []),
    ]);
  });

  function handleFavoriteToggle() {
    const p = galleryState?.current?.path;
    if (!p) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    const res = favoritesDialog.toggle(p);
    showInfoToast(res.added ? t('fav.added', { count: res.count }) : t('fav.removed', { count: res.count }));
  }

  function handleSplitCompareOpen() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    let nextPath = null;
    if (galleryState?.files?.length > 1) {
      const idx = galleryState.currentIndex || 0;
      for (let off = 1; off < galleryState.files.length; off++) {
        const cand = galleryState.files[(idx + off) % galleryState.files.length];
        if (cand && !cand.isVideo) {
          nextPath = cand.path;
          break;
        }
      }
    }
    splitCompareDialog.open(viewport.image, nextPath);
  }

  function handleWatermarkOpen() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    watermarkDialog.open(viewport.image);
  }

  function handleSocialFrameOpen() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    socialFrameDialog.open(viewport.image);
  }

  async function handleAutoEnhance() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    try {
      aiPreview.showLoading({
        title: t('cmd.enhance.title'),
        subtitle: `${viewport.image.width} × ${viewport.image.height}`,
        detail: t('enhance.detail'),
      });
      aiPreview.setProgress(45, t('enhance.detail'));
      await new Promise((r) => requestAnimationFrame(r));
      const res = await autoEnhanceImage(viewport.image);
      const dataUrl = await blobToDataUrl(res.blob);
      const beforeSrc = bitmapToPreviewUrl(viewport.image.bitmap, viewport.image.width, viewport.image.height);
      aiPreview.showResult({
        title: t('cmd.enhance.title'),
        subtitle: t('enhance.doneSub', { w: res.width, h: res.height }),
        beforeSrc,
        afterSrc: dataUrl,
        onCopy: async () => {
          if (api?.writeClipboardImage) {
            await api.writeClipboardImage(dataUrl);
            showInfoToast(t('enhance.copied'));
          }
        },
        onSave: async () => {
          await savePngDataUrl(dataUrl, '_enhanced.png', t('aip.save'));
        },
      });
    } catch (err) {
      aiPreview.close();
      showError(err.message);
    }
  }

  async function handleQrScan() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    try {
      const codes = await scanBarcodes(viewport.image.bitmap);
      if (!codes || codes.length === 0) {
        showInfoToast(t('qr.none'));
        return;
      }
      const first = codes[0].rawValue;
      await navigator.clipboard.writeText(first).catch(() => {});
      showInfoToast(t('qr.copied', { value: first }));
    } catch (err) {
      showError(err.message);
    }
  }

  function handleDocumentScan() {
    if (!viewport.image?.bitmap) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    const beforeSrc = bitmapToPreviewUrl(viewport.image.bitmap, viewport.image.width, viewport.image.height);
    documentScanner.open(viewport.image.bitmap, viewport.image.width, viewport.image.height, async (blob, outW, outH) => {
      const dataUrl = await blobToDataUrl(blob);
      aiPreview.showResult({
        title: t('doc.doneTitle'),
        subtitle: t('doc.doneSub', { w: outW, h: outH }),
        beforeSrc,
        afterSrc: dataUrl,
        onCopy: async () => {
          if (api?.writeClipboardImage) {
            await api.writeClipboardImage(dataUrl);
            showInfoToast(t('doc.copied'));
          }
        },
        onSave: async () => {
          await savePngDataUrl(dataUrl, '_scan.png', t('aip.save'));
        },
      });
    });
  }

  function handleCollageOpen() {
    const initial = [];
    if (galleryState?.current?.path) initial.push(galleryState.current.path);
    collageDialog.open(initial);
  }

  function handleSmartSearchOpen() {
    if (!galleryState?.files || galleryState.files.length === 0) {
      showInfoToast(t('msg.openImageFirst'));
      return;
    }
    smartSearchDialog.open(galleryState.files);
  }

  window.addEventListener('vuno:clean-copy', () => handleCleanCopy());

  // Initialize Command Palette (Ctrl+K)
  const commandPalette = new CommandPalette(commandPaletteContainer, () => [
    {
      id: 'annotate',
      badge: '✏️',
      title: t('cmd.annotate.title'),
      desc: t('cmd.annotate.desc'),
      keywords: 'annotate draw arrow step blur ciz ok isaretle',
      action: () => {
        if (!viewport.image?.bitmap) {
          showInfoToast(t('msg.openImageFirst'));
          return;
        }
        quickAnnotate.open();
      },
    },
    {
      id: 'privacy-redact',
      badge: '🛡️',
      title: t('cmd.privacy.title'),
      desc: t('cmd.privacy.desc'),
      keywords: 'redact privacy sansur iban telefon kimlik gizle phone email',
      action: () => handlePrivacyRedact(),
    },
    {
      id: 'clean-copy',
      badge: '🧹',
      title: t('meta.cleanCopy'),
      desc: t('cmd.cleanCopy.desc'),
      keywords: 'exif gps clean strip gizlilik temiz kopyala metadata',
      action: () => handleCleanCopy(),
    },
    {
      id: 'smart-upscale',
      badge: '✨',
      title: t('cmd.upscale.title'),
      desc: t('cmd.upscale.desc'),
      keywords: 'upscale 2x enhance netlestir buyut hd 4k sharpen',
      action: () => handleSmartUpscale(),
    },
    {
      id: 'ai-cutout',
      badge: '🪄',
      title: t('cmd.aiCutout.title'),
      desc: t('cmd.aiCutout.desc'),
      keywords: 'remove background cutout arka plan sil seffaf png ai transparent',
      action: () => handleAiCutout(),
    },
    {
      id: 'ai-face-restore',
      badge: '👤',
      title: t('cmd.aiFace.title'),
      desc: t('cmd.aiFace.desc'),
      keywords: 'face restore gfpgan yuz onar netlestir eski foto ai old photo',
      action: () => handleAiFaceRestore(),
    },
    {
      id: 'auto-enhance',
      badge: '🌟',
      title: t('cmd.enhance.title'),
      desc: t('cmd.enhance.desc'),
      keywords: 'auto enhance isik renk kontrast duzelt iyilestir light color',
      action: () => handleAutoEnhance(),
    },
    {
      id: 'qr-scan',
      badge: '📱',
      title: t('cmd.qr.title'),
      desc: t('cmd.qr.desc'),
      keywords: 'qr barcode tara oku link iban wifi scan code',
      action: () => handleQrScan(),
    },
    {
      id: 'doc-scan',
      badge: '📄',
      title: t('cmd.docScan.title'),
      desc: t('cmd.docScan.desc'),
      keywords: 'document scanner belge fis tarama perspektif duzelt pdf receipt',
      action: () => handleDocumentScan(),
    },
    {
      id: 'collage-pdf',
      badge: '🧩',
      title: t('cmd.collage.title'),
      desc: t('cmd.collage.desc'),
      keywords: 'collage kolaj pdf birlestir yan yana merge',
      action: () => handleCollageOpen(),
    },
    {
      id: 'smart-search',
      badge: '🔎',
      title: t('cmd.smartSearch.title'),
      desc: t('cmd.smartSearch.desc'),
      keywords: 'search ara ocr metin klasor fatura iban filename',
      action: () => handleSmartSearchOpen(),
    },
    {
      id: 'fav-toggle',
      badge: '⭐',
      title: t('cmd.favToggle.title'),
      desc: t('cmd.favToggle.desc'),
      shortcut: 'Ctrl+D',
      keywords: 'favorite star cull favori yildiz ayikla sec',
      action: () => handleFavoriteToggle(),
    },
    {
      id: 'fav-manage',
      badge: '📂',
      title: t('cmd.favManage.title'),
      desc: t('cmd.favManage.desc'),
      keywords: 'favorites folder copy culling favori klasor kopyala',
      action: () => favoritesDialog.open(),
    },
    {
      id: 'split-compare',
      badge: '⇆',
      title: t('cmd.splitCompare.title'),
      desc: t('cmd.splitCompare.desc'),
      keywords: 'compare split before after perde karsilastir',
      action: () => handleSplitCompareOpen(),
    },
    {
      id: 'watermark',
      badge: '✍️',
      title: t('cmd.watermark.title'),
      desc: t('cmd.watermark.desc'),
      keywords: 'watermark signature filigran imza logo metin',
      action: () => handleWatermarkOpen(),
    },
    {
      id: 'social-frame',
      badge: '🖼️',
      title: t('cmd.socialFrame.title'),
      desc: t('cmd.socialFrame.desc'),
      keywords: 'social instagram story frame blur cerceve 4:5 9:16 1:1',
      action: () => handleSocialFrameOpen(),
    },
    {
      id: 'ocr',
      badge: '🔤',
      title: t('hud.ocr'),
      shortcut: 'O',
      keywords: 'ocr text metin kopyala',
      action: () => galleryState?.current?.path && liveTextOverlay.toggle(galleryState.current.path),
    },
    {
      id: 'crop',
      badge: '✂️',
      title: t('hud.crop'),
      shortcut: 'C',
      keywords: 'crop kirp duzelt',
      action: () => document.getElementById('hud-crop')?.click(),
    },
    {
      id: 'eraser',
      badge: '🪄',
      title: t('hud.eraser'),
      shortcut: 'E',
      keywords: 'magic eraser silgi nesne kaldir',
      action: () => document.getElementById('hud-magic-eraser')?.click(),
    },
    {
      id: 'compress',
      badge: '⚡',
      title: t('hud.compress'),
      keywords: 'compress sikistir boyut kucult',
      action: () => document.getElementById('hud-compress')?.click(),
    },
    {
      id: 'info',
      badge: 'ℹ️',
      title: t('hud.info'),
      shortcut: 'I',
      keywords: 'info exif metadata c2pa ai',
      action: () => metadataPanel.toggle(),
    },
    {
      id: 'snip',
      badge: '📸',
      title: t('hud.snip'),
      shortcut: 'INS',
      keywords: 'snip ekran kes alinti video',
      action: () => api?.launchSnipper?.(),
    },
    {
      id: 'batch',
      badge: '📦',
      title: t('hud.batch'),
      shortcut: 'B',
      keywords: 'batch toplu donustur',
      action: () => document.getElementById('hud-batch-convert')?.click(),
    },
    {
      id: 'gallery',
      badge: '🖼️',
      title: t('hud.gallery'),
      shortcut: 'G',
      keywords: 'smart gallery akilli galeri',
      action: () => document.getElementById('hud-smart-gallery')?.click(),
    },
    {
      id: 'settings',
      badge: '⚙️',
      title: t('settings.button'),
      keywords: 'settings ayarlar tema dil',
      action: () => document.getElementById('btn-quick-win-integration')?.click(),
    },
  ]);

  document.getElementById('btn-command-palette')?.addEventListener('click', () => {
    commandPalette.toggle();
  });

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
      if (slideshow.isOpen) {
      slideshow.close();
    } else {
      if (viewport.image) {
        slideshow.open(viewport.image, galleryState?.currentIndex || 0, galleryState?.total || 1);
      } else {
        showInfoToast(t('msg.needImageSlideshow'));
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
        showSaveSuccessToast(t('msg.compressCopied'));
        compressorDialog.hide();
      }
    }
  });

  // Pin Current View to Desktop
  async function pinCurrentToDesktop() {
    if (!viewport.image) {
      showInfoToast(t('msg.needImagePin'));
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
        showSaveSuccessToast(t('msg.pinned'));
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
      showInfoToast(t('msg.needImageCompress'));
    }
  }

  btnQuickCompress?.addEventListener('click', triggerCompress);
  hudPin?.addEventListener('click', () => pinCurrentToDesktop());
  hudCompress?.addEventListener('click', triggerCompress);

  // Initialize Windows 11/12 Integration Modal Dialog
  const winIntegration = new WinIntegrationDialog(winIntegrationContainer, api, (msg) => showInfoToast(msg));
  btnQuickWinIntegration?.addEventListener('click', () => winIntegration.open());

  // Otomatik güncelleme kontrolü + header bar rozeti ("Güncelleme var")
  const btnHeaderUpdate = document.getElementById('btn-header-update');
  const setHeaderUpdateBadge = (res) => {
    if (!btnHeaderUpdate) return;
    if (res && res.updateAvailable) {
      btnHeaderUpdate.hidden = false;
      btnHeaderUpdate.title = `Vuno Vision v${res.latestVersion} hazır — kurmak için tıkla`;
    } else {
      btnHeaderUpdate.hidden = true;
    }
  };
  winIntegration.onUpdateBadge = setHeaderUpdateBadge;
  btnHeaderUpdate?.addEventListener('click', () => winIntegration.openToUpdates());

  const runSilentUpdateCheck = async () => {
    if (!api || typeof api.checkForUpdates !== 'function') return;
    try {
      const res = await api.checkForUpdates();
      if (res && res.success && res.updateAvailable) {
        winIntegration.applyAvailableUpdate(res);
      } else if (res && res.success) {
        setHeaderUpdateBadge(null);
      }
    } catch (_) {}
  };
  setTimeout(runSilentUpdateCheck, 3000);
  setInterval(runSilentUpdateCheck, 6 * 60 * 60 * 1000);

  // Screen Snipping Tool & Clipboard Monitor Engine
  async function triggerScreenSnip() {
    if (!api || typeof api.captureScreen !== 'function') return;
    try {
      await api.captureScreen();
    } catch (err) {
      showError(t('msg.snipFailed', { message: err.message }));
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
      if (quickAnnotate.isOpen) quickAnnotate.close();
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

        showInfoToast(t('msg.snipImported'));
      } catch (err) {
        showError(t('msg.importFailed', { message: err.message }));
      }
    });

    api.onSnipCopied?.(() => {
      showInfoToast(t('msg.snipCopied'));
    });

    api.onSnipUploaded?.((url) => {
      showInfoToast(t('msg.snipUploaded', { url }));
    });
  }

  async function triggerPasteFromClipboard() {
    if (!api || typeof api.readClipboard !== 'function') return;
    try {
      const res = await api.readClipboard();
      if (!res || !res.hasImage) {
        showInfoToast(t('msg.clipboardEmpty'));
        return;
      }

      // 1. If user copied a file from Windows Explorer or Desktop
      if (res.isFilePath && res.filePath) {
        const openRes = await api.openFile(res.filePath);
        if (openRes && openRes.success) {
          showInfoToast(t('msg.clipboardOpened', { name: res.filePath.split(/[\\/]/).pop() }));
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
      if (quickAnnotate.isOpen) quickAnnotate.close();
        cache.set(pasteData.path, pasteData, [], 'high');
        viewport.setImage(pasteData, true, false);

        if (windowTitle) windowTitle.textContent = 'Vuno Vision';
        document.title = `${pasteData.name} - Vuno Vision`;
        if (filePill) filePill.style.display = 'flex';
        if (pillName) pillName.textContent = pasteData.name;
        if (pillDims) pillDims.textContent = `${bitmap.width} × ${bitmap.height}`;
        if (pillPos) pillPos.textContent = 'Pano';

        showInfoToast(t('msg.pasted'));
      }
    } catch (err) {
      showError(t('msg.clipboardReadFailed', { message: err.message }));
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
        showInfoToast(t('msg.copied'));
      }
    } catch (err) {
      showError(t('msg.copyFailed', { message: err.message }));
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
  let uploadInFlight = false;
  hudUpload?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!viewport.image || !viewport.image.bitmap) {
      showInfoToast(t('msg.needImageUpload'));
      return;
    }
    if (uploadInFlight || !api || typeof api.uploadImage !== 'function') return;
    uploadInFlight = true;
    hudUpload.disabled = true;
    showInfoToast(t('msg.uploading'));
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
        showInfoToast(res.url ? t('msg.uploaded', { url: res.url }) : t('msg.uploadedNoUrl'));
      } else {
        showError(t('msg.uploadFailed', { message: res?.error || t('settings.unknown') }));
      }
    } catch (err) {
      showError(t('msg.uploadError', { message: err.message }));
    } finally {
      uploadInFlight = false;
      hudUpload.disabled = false;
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
      btnMax.dataset.restored = '1';
      btnMax.title = t('win.restore');
    } else {
      iconMax.innerHTML = `<rect x="2" y="2" width="8" height="8" rx="1"/>`;
      btnMax.dataset.restored = '';
      btnMax.title = t('win.maximize');
    }
  }

  // Toast notification
  let toastTimer = null;
  function showError(msg) {
    if (!toastError || !toastDesc) return;
    toastDesc.textContent = localizeError(msg) || t('toast.errorFallback');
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
    if (loadingText) {
      loadingText.dataset.busy = '1';
      loadingText.textContent = msg || t('loading.generic');
    }
    clearTimeout(loadingDebounceTimer);
    loadingDebounceTimer = setTimeout(() => {
      if (isLoadingActive && loadingOverlay) {
        loadingOverlay.style.display = 'flex';
        if (loadingText) loadingText.textContent = msg || t('loading.generic');
      }
    }, 150);
  }

  function stopLoading() {
    isLoadingActive = false;
    if (loadingText) loadingText.dataset.busy = '';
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
    if (videoPreview.isOpen && videoPreview.currentPath === targetPath) {
      return;
    }
    if (!videoPreview.isOpen && viewport.image && viewport.image.path === targetPath) {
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
        startLoading(targetPath.toLowerCase().endsWith('.heic') ? t('loading.heic') : t('loading.image'));
        imageData = await loader.load(targetPath);
      }

      const decodeTimeMs = (performance.now() - t0).toFixed(1);

      if (reqId !== activeLoadId) return;

      stopLoading();

      if (!imageData || !imageData.bitmap) {
        throw new Error('Görsel çözülemedi veya boş.');
      }

      if (welcomeBox) welcomeBox.style.display = 'none';
      if (quickAnnotate.isOpen) quickAnnotate.close();

      const protectedPaths = preloadManager.getProtectedPaths();
      cache.set(targetPath, imageData, protectedPaths, 'high');

      // Video items render exclusively via VideoPreview, never on the image canvas
      const isVideoItem = Boolean(imageData.isVideo) || /\.(mp4|webm|mov)$/i.test(targetPath);
      if (isVideoItem) {
        imageData.isVideo = true;
        if (cropTool.isOpen) cropTool.cancel();
        if (magicEraser.isOpen) magicEraser.close();
        if (liveTextOverlay.isOpen) liveTextOverlay.close();
        animatedPlayer.check('', null);
        livePhoto.check(targetPath);
        viewport.setImage(null);
        updateHeaderPill(imageData);
        updateTelemetry(imageData, isCacheHit, decodeTimeMs, reqId);
        videoPreview.open(imageData);
        return;
      }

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

      // Close video preview if switching to a normal image
      videoPreview.check(imageData);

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
      if (err && (err.name === 'AbortError' || String(err.message).toLowerCase().includes('aborted'))) {
        if (reqId === activeLoadId) stopLoading();
        return;
      }
      if (reqId === activeLoadId) {
        stopLoading();
        if (isMissingFileError(err)) {
          noteMissingFile();
          return;
        }
        showError(err.message || t('msg.loadFailed'));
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
      dbgDecodeTime.textContent = isHit ? t('dbg.cacheHitTime') : `${decodeMs} ms ${imageData.isHeic ? '(Worker)' : (imageData.isRaw ? '(RAW)' : '(Native)')}`;
    }
    if (dbgCacheStatus) {
      dbgCacheStatus.textContent = isHit ? t('dbg.hit') : t('dbg.miss');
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

  function gallerySignature(state) {
    if (!state) return '';
    const directory = state.directory || '';
    const paths = (state.files || []).map((file) => file.path).join('\n');
    return `${directory}\n${paths}`;
  }

  function clearGalleryView() {
    galleryState = null;
    videoPreview.close();
    viewport.setImage(null);
    preloadManager.update([], -1);
    filmstrip.setFiles([], -1);
    if (welcomeBox) welcomeBox.style.display = 'flex';
    if (filePill) filePill.style.display = 'none';
    if (windowTitle) windowTitle.textContent = 'Vuno Vision';
    document.title = 'Vuno Vision';
  }

  // Handle file opened / gallery state updates
  function handleGalleryUpdate(state) {
    if (!state || !state.current) {
      if (state && Array.isArray(state.files) && state.files.length === 0) {
        clearGalleryView();
      }
      return;
    }

    // Ensure bottom bars are visible when an image is opened
    showBottomBars();

    // Rebuild the filmstrip when the folder or the actual file paths change.
    // A same-length list can still be stale after a deleted file is replaced.
    const isNewGallery = !galleryState || gallerySignature(galleryState) !== gallerySignature(state);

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
      showInfoToast(t('msg.undoErase'));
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
      showInfoToast(t('msg.redoErase'));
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

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      commandPalette.toggle();
      return;
    }

    if (e.key === 'Escape') {
      if (commandPalette.isOpen) {
        commandPalette.close();
        return;
      }
      if (quickAnnotate.isOpen) {
        quickAnnotate.close();
        return;
      }
    }

    if (commandPalette.isOpen || isInputFocused) return;

    if (quickAnnotate.isOpen) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        document.getElementById('ann-undo')?.click();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        quickAnnotate.copyResult();
      }
      return;
    }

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
    } else if (videoPreview.isOpen && e.code === 'Space') {
      e.preventDefault();
      videoPreview.togglePlay();
    } else if (videoPreview.isOpen && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'm') {
      e.preventDefault();
      videoPreview.toggleMute();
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
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      handleFavoriteToggle();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      // Ctrl+P = Pin to Desktop
      e.preventDefault();
      pinCurrentToDesktop();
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
        showInfoToast(t('msg.clipboardClosed'));
        return;
      }

    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      // Toggle Debug HUD
      e.preventDefault();
      isDebugVisible = !isDebugVisible;
      if (debugHud) debugHud.style.display = isDebugVisible ? 'flex' : 'none';
      if (isDebugVisible) ensureFpsLoop();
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

  // FPS sampling runs only while the debug HUD is open, so an idle viewer does not wake every frame.
  let frameCount = 0;
  let lastTime = performance.now();
  let fpsLoopActive = false;

  function fpsLoop() {
    if (!isDebugVisible) {
      fpsLoopActive = false;
      return;
    }
    frameCount++;
    const now = performance.now();
    if (now - lastTime >= 1000) {
      const fps = Math.round((frameCount * 1000) / (now - lastTime));
      if (dbgFps) dbgFps.textContent = fps;
      frameCount = 0;
      lastTime = now;

      const stats = cache.getStats();
      if (dbgCache) dbgCache.textContent = `${stats.count} öğe (${stats.totalMemoryMB} / 450 MB)`;
      const thumbStats = thumbCache.getStats();
      if (dbgThumbCache) dbgThumbCache.textContent = `${thumbStats.count} öğe (${thumbStats.totalMemoryMB} / 35 MB)`;
    }
    requestAnimationFrame(fpsLoop);
  }

  function ensureFpsLoop() {
    if (fpsLoopActive || !isDebugVisible) return;
    fpsLoopActive = true;
    frameCount = 0;
    lastTime = performance.now();
    requestAnimationFrame(fpsLoop);
  }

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


// Vuno Vision — Fare Takipli & Göz Kırpan Yörüngeli Maskot (Göz + İris Hareketi)
(() => {
  const mascot = document.getElementById('vv-mascot');
  const pupils = document.querySelectorAll('#vv-mascot .vv-pupil');
  const irises = document.querySelectorAll('#vv-mascot .vv-iris');
  const welcomeBox = document.getElementById('welcome-box');
  if (!mascot || !pupils.length) return;
  let lastPointerMove = 0;

  const isVisible = () => welcomeBox && welcomeBox.style.display !== 'none' && !welcomeBox.hidden;
  const applyGaze = (nx, ny) => {
    const px = nx * 16;
    const py = ny * 13;
    const ix = nx * 9;
    const iy = ny * 8;
    pupils.forEach((p) => { p.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; });
    irises.forEach((ir) => { ir.style.transform = `translate(${ix.toFixed(1)}px, ${iy.toFixed(1)}px)`; });
  };
  const resetGaze = () => applyGaze(0, 0);
  const blink = () => {
    mascot.classList.add('blinking');
    setTimeout(() => mascot.classList.remove('blinking'), 150);
  };
  const scheduleBlink = () => {
    setTimeout(() => {
      if (isVisible()) blink();
      scheduleBlink();
    }, 4200 + Math.random() * 2600);
  };
  scheduleBlink();
  mascot.addEventListener('click', (e) => { e.stopPropagation(); blink(); });

  window.addEventListener('pointermove', (ev) => {
    if (!isVisible()) return;
    lastPointerMove = Date.now();
    const rect = mascot.getBoundingClientRect();
    if (rect.width <= 0) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = ev.clientX - cx;
    const dy = ev.clientY - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const mag = Math.min(1, dist / 240);
    applyGaze((dx / dist) * mag, (dy / dist) * mag);
  });
  window.addEventListener('pointerleave', resetGaze);

  const idleSeq = [[0, 0], [-0.85, -0.08], [0, 0], [0.85, -0.08], [0.35, -0.55], [0, 0], [-0.65, 0.25], [0, 0]];
  let idleIdx = 0;
  setInterval(() => {
    if (!isVisible() || Date.now() - lastPointerMove < 2200) return;
    const [gx, gy] = idleSeq[idleIdx % idleSeq.length];
    idleIdx += 1;
    applyGaze(gx, gy);
  }, 1900);
})();
