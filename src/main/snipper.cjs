/**
 * Vuno Vision - Real Interactive Screen Snipping Controller
 * Freezes the desktop, opens fullscreen selection overlay, crops exact rectangle,
 * copies to clipboard and sends to Vuno Vision.
 */

const { BrowserWindow, ipcMain, screen, desktopCapturer, clipboard, nativeImage, shell, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { exec } = require('child_process');
const { uploadImage } = require('./uploader.cjs');
const { handleRecognizeText } = require('./ocr-backend.cjs');

let snipWindow = null;
let isLaunching = false;
let launchStartedAt = 0;
let activeCleanup = null;
let activeRecordingMode = false;

function unregisterEscapeShortcut() {
  try {
    globalShortcut.unregister('Escape');
  } catch (_) {}
}

function forceCleanupSnipper() {
  if (typeof activeCleanup === 'function') {
    try { activeCleanup(); } catch (_) {}
    return;
  }
  unregisterEscapeShortcut();
  if (snipWindow && !snipWindow.isDestroyed()) {
    try { snipWindow.destroy(); } catch (_) {}
  }
  snipWindow = null;
  activeRecordingMode = false;
  isLaunching = false;
  launchStartedAt = 0;
  clearSnipIpc();
}

function clearSnipIpc() {
  const handlers = [
    'snip:getInitData',
    'snip:upload',
    'snip:saveVideo',
    'snip:saveGif',
    'snip:extractText',
    'snip:saveImageAs',
    'snip:quickSave',
    'snip:showItemInFolder',
    'snip:getDefaultFolder',
  ];
  const listeners = [
    'snip:recordMode',
    'snip:previewMode',
    'snip:completeSave',
    'snip:done',
    'snip:copy',
    'snip:pin',
    'snip:cancel',
    'snip:finishUpload',
    'snip:openExternal',
    'snip:copyText',
  ];
  for (const ch of handlers) {
    try { ipcMain.removeHandler(ch); } catch (_) {}
  }
  for (const ch of listeners) {
    try { ipcMain.removeAllListeners(ch); } catch (_) {}
  }
}

/**
 * Launch interactive screen snipping tool
 * @param {import('electron').BrowserWindow} mainWindow 
 */
async function launchSnipper(mainWindow) {
  // Guard against stuck isLaunching flag (e.g. if a previous capture stalled > 5s)
  if (isLaunching) {
    if (Date.now() - launchStartedAt < 5000) {
      return;
    }
    isLaunching = false;
  }

  if (snipWindow && !snipWindow.isDestroyed()) {
    // If actively recording video, keep recording alive and bring the HUD to front
    if (activeRecordingMode) {
      try {
        snipWindow.setAlwaysOnTop(true, 'screen-saver');
        if (typeof snipWindow.moveTop === 'function') snipWindow.moveTop();
        snipWindow.show();
        snipWindow.focus();
      } catch (_) {}
      return;
    }
    // Otherwise destroy any existing/stale overlay and launch a fresh capture on the active display
    forceCleanupSnipper();
  }

  isLaunching = true;
  launchStartedAt = Date.now();
  clearSnipIpc();

  const wasVisible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();

  // 1. Identify active display nearest to user cursor (Multi-Monitor Safe)
  const cursorPoint = screen.getCursorScreenPoint();
  const activeDisplay = screen.getDisplayNearestPoint(cursorPoint) || screen.getPrimaryDisplay();
  const { width, height, x, y } = activeDisplay.bounds;
  const scale = activeDisplay.scaleFactor || 1;

  let captureDataUrl = null;
  let targetSourceId = 'screen:0:0';
  try {
    const sources = await Promise.race([
      desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
          width: Math.round(width * scale),
          height: Math.round(height * scale),
        },
        fetchWindowIcons: false
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Desktop capture timeout')), 3000)),
    ]);

    if (sources && sources.length > 0) {
      // In Electron on Windows, sources are ordered matching screen.getAllDisplays()
      const allDisplays = screen.getAllDisplays();
      const dispIndex = allDisplays.findIndex(d => d.id === activeDisplay.id);
      const targetSource = (dispIndex >= 0 && dispIndex < sources.length) ? sources[dispIndex] : sources[0];
      targetSourceId = targetSource?.id || 'screen:0:0';

      if (targetSource && !targetSource.thumbnail.isEmpty()) {
        const url = targetSource.thumbnail.toDataURL();
        if (url && url.length > 100) {
          captureDataUrl = url;
        }
      }
    }
  } catch (err) {
    console.error('Desktop capture error:', err);
  } finally {
    isLaunching = false;
    launchStartedAt = 0;
  }

  // 3. Create fullscreen borderless overlay window on active display
  snipWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    backgroundColor: '#00000000',
    enableLargerThanScreen: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/snip-preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    }
  });

  activeRecordingMode = false;

  ipcMain.handle('snip:getInitData', () => {
    return { dataUrl: captureDataUrl, sourceId: targetSourceId };
  });

  // While recording, shrink the overlay to just the floating HUD so that no fullscreen
  // layered window sits on top of the screen being captured.
  ipcMain.on('snip:recordMode', (_event, b) => {
    if (!snipWindow || snipWindow.isDestroyed() || !b) return;
    activeRecordingMode = true;
    unregisterEscapeShortcut();
    try {
      snipWindow.setBounds({
        x: x + Math.round(b.left),
        y: y + Math.round(b.top),
        width: Math.round(b.width),
        height: Math.round(b.height)
      });
    } catch (_) {}
  });

  ipcMain.on('snip:previewMode', () => {
    if (!snipWindow || snipWindow.isDestroyed()) return;
    try {
      snipWindow.setBounds({ x, y, width, height });
      snipWindow.focus();
    } catch (_) {}
    activeRecordingMode = false;
  });

  let snipHtmlPath = path.join(__dirname, '../../dist/snip.html');
  if (!fs.existsSync(snipHtmlPath)) {
    snipHtmlPath = path.join(__dirname, '../renderer/snip.html');
  }
  snipWindow.loadFile(snipHtmlPath);

  let didShow = false;
  let didSendInit = false;
  const sendInitPayload = () => {
    if (didSendInit || !snipWindow || snipWindow.isDestroyed()) return;
    if (snipWindow.webContents.isLoadingMainFrame()) return;
    didSendInit = true;
    try {
      snipWindow.webContents.send('snip:init', { dataUrl: captureDataUrl, sourceId: targetSourceId });
    } catch (_) {}
  };

  const showOverlay = () => {
    if (didShow || !snipWindow || snipWindow.isDestroyed()) return;
    didShow = true;
    try {
      snipWindow.setBounds({ x, y, width, height });
      snipWindow.setAlwaysOnTop(true, 'screen-saver');
      if (typeof snipWindow.moveTop === 'function') snipWindow.moveTop();
      snipWindow.show();
      snipWindow.focus();

      // Register native Escape failsafe (ignored while recording)
      try {
        unregisterEscapeShortcut();
        globalShortcut.register('Escape', () => {
          if (activeRecordingMode) return;
          cleanup();
          if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
            mainWindow.focus();
          }
        });
      } catch (_) {}

      sendInitPayload();
    } catch (err) {
      console.error('[Snipper Error] Failed during showOverlay:', err);
      cleanup();
      if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  };

  snipWindow.once('ready-to-show', showOverlay);
  snipWindow.webContents.once('did-finish-load', () => {
    showOverlay();
    sendInitPayload();
  });
  // Failsafe if ready-to-show is delayed on a transparent window after Windows sleep/GPU reset
  const showFallbackTimer = setTimeout(showOverlay, 1200);

  // 5. Handle Snipping Actions & Cleanup
  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    activeCleanup = null;
    activeRecordingMode = false;
    isLaunching = false;
    launchStartedAt = 0;
    clearTimeout(showFallbackTimer);
    unregisterEscapeShortcut();
    if (snipWindow && !snipWindow.isDestroyed()) {
      try {
        snipWindow.destroy();
      } catch (_) {}
    }
    snipWindow = null;
    clearSnipIpc();
  };
  activeCleanup = cleanup;

  snipWindow.on('closed', () => {
    cleanup();
  });

  // Immediate failsafes if window ever hangs or loses responsiveness
  snipWindow.on('unresponsive', () => {
    console.warn('[Snipper Failsafe] Window became unresponsive, closing overlay immediately');
    cleanup();
    if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  snipWindow.webContents.on('render-process-gone', () => {
    cleanup();
    if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  ipcMain.on('snip:openExternal', (_event, url) => {
    if (url) {
      try {
        shell.openExternal(url);
      } catch (_) {}
    }
  });

  ipcMain.on('snip:copyText', (_event, text) => {
    if (text) {
      try {
        clipboard.writeText(text);
      } catch (_) {}
    }
  });

  ipcMain.handle('snip:upload', async (_event, result) => {
    if (!result || !result.dataUrl) return { success: false, error: 'Görsel verisi yok' };
    try {
      const isVideo = /^data:video\//.test(result.dataUrl);
      const uploadRes = await uploadImage(result.dataUrl, result.filename || `snip_${Date.now()}.png`);
      if (uploadRes && uploadRes.success && uploadRes.url) {
        try { clipboard.writeText(uploadRes.url); } catch (_) {}
      }
      if (!isVideo && uploadRes && uploadRes.success && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('snip:uploaded', uploadRes.url);
      }
      return uploadRes;
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snip:saveVideo', async (_event, params) => {
    try {
      const { dialog } = require('electron');
      const defaultName = params?.defaultName || `vuno_kayit_${Date.now()}.mp4`;
      const isMp4 = defaultName.endsWith('.mp4');
      const ext = isMp4 ? 'mp4' : 'webm';

      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(false);
      }

      const { canceled, filePath } = await dialog.showSaveDialog(snipWindow || mainWindow, {
        title: 'Ekran Kaydını Kaydet',
        defaultPath: defaultName,
        filters: [
          { name: isMp4 ? 'MP4 Video' : 'WebM Video', extensions: [ext] },
          { name: 'Tüm Videolar', extensions: ['mp4', 'webm', 'mkv'] },
          { name: 'Tüm Dosyalar', extensions: ['*'] }
        ]
      });

      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(true, 'screen-saver');
      }

      if (canceled || !filePath) return { success: false, canceled: true };

      const dataUrl = params?.dataUrl || '';
      const b64Idx = dataUrl.indexOf(';base64,');
      const base64Data = b64Idx !== -1 
        ? dataUrl.slice(b64Idx + 8) 
        : dataUrl.replace(/^data:[^,]*,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      await fs.promises.writeFile(filePath, buffer);
      return { success: true, filePath };
    } catch (err) {
      console.error('saveVideo error:', err);
      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(true, 'screen-saver');
      }
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snip:saveGif', async (_event, params) => {
    try {
      const { dialog } = require('electron');
      const defaultName = params?.defaultName || `vuno_kayit_${Date.now()}.gif`;

      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(false);
      }

      const { canceled, filePath } = await dialog.showSaveDialog(snipWindow || mainWindow, {
        title: 'Animasyonlu GIF Olarak Kaydet',
        defaultPath: defaultName,
        filters: [
          { name: 'Animasyonlu GIF (*.gif)', extensions: ['gif'] },
          { name: 'Tüm Dosyalar', extensions: ['*'] }
        ]
      });

      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(true, 'screen-saver');
      }

      if (canceled || !filePath) return { success: false, canceled: true };

      const dataUrl = params?.dataUrl || '';
      const b64Idx = dataUrl.indexOf(';base64,');
      const base64Data = b64Idx !== -1 
        ? dataUrl.slice(b64Idx + 8) 
        : dataUrl.replace(/^data:[^,]*,/, '');
      const buffer = Buffer.from(base64Data, 'base64');

      const tempWebm = path.join(os.tmpdir(), `vuno_temp_${Date.now()}_${Math.random().toString(36).slice(2)}.webm`);
      await fs.promises.writeFile(tempWebm, buffer);

      return new Promise((resolve) => {
        const cmd = `ffmpeg -y -i "${tempWebm}" -vf "fps=14,scale=min(iw\\,720):-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3" "${filePath}"`;
        exec(cmd, { encoding: 'utf8', timeout: 35000 }, async (err) => {
          try {
            if (fs.existsSync(tempWebm)) await fs.promises.unlink(tempWebm);
          } catch (_) {}

          if (err) {
            console.error('[Snip GIF Error]', err);
            resolve({ success: false, error: err.message });
          } else {
            resolve({ success: true, filePath });
          }
        });
      });
    } catch (err) {
      console.error('saveGif error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snip:extractText', async (_event, dataUrl) => {
    if (!dataUrl) return { success: false, error: 'Görsel verisi yok' };
    try {
      const b64Idx = dataUrl.indexOf(';base64,');
      const base64Data = b64Idx !== -1 
        ? dataUrl.slice(b64Idx + 8) 
        : dataUrl.replace(/^data:[^,]*,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const res = await handleRecognizeText({ buffer });
      const text = (res?.text || '').trim();
      if (text) {
        try { clipboard.writeText(text); } catch (_) {}
      }
      return { success: true, text, lineCount: res?.lineCount || 0 };
    } catch (err) {
      console.error('[Snip OCR Error]', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snip:getDefaultFolder', () => {
    try {
      const { app } = require('electron');
      const target = path.join(app.getPath('pictures') || app.getPath('desktop'), 'Vuno Screenshots');
      if (!fs.existsSync(target)) {
        fs.mkdirSync(target, { recursive: true });
      }
      return target;
    } catch (_) {
      return null;
    }
  });

  ipcMain.handle('snip:saveImageAs', async (_event, params) => {
    try {
      const { dialog, app } = require('electron');
      let targetFolder = params?.folder;
      if (!targetFolder || !fs.existsSync(targetFolder)) {
        targetFolder = path.join(app.getPath('pictures') || app.getPath('desktop'), 'Vuno Screenshots');
        if (!fs.existsSync(targetFolder)) {
          fs.mkdirSync(targetFolder, { recursive: true });
        }
      }

      const defaultName = params?.defaultName || `Vuno_Snip_${Date.now()}.png`;
      const defaultPath = path.join(targetFolder, defaultName);

      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(false);
      }

      const { canceled, filePath } = await dialog.showSaveDialog(snipWindow || mainWindow, {
        title: 'Ekran Alıntısını Farklı Kaydet',
        defaultPath,
        filters: [
          { name: 'PNG Görseli (*.png)', extensions: ['png'] },
          { name: 'JPEG Görseli (*.jpg;*.jpeg)', extensions: ['jpg', 'jpeg'] },
          { name: 'WebP Görseli (*.webp)', extensions: ['webp'] },
          { name: 'Tüm Dosyalar (*.*)', extensions: ['*'] }
        ]
      });

      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(true, 'screen-saver');
      }

      if (canceled || !filePath) return { success: false, canceled: true };

      const dataUrl = params?.dataUrl || '';
      const b64Idx = dataUrl.indexOf(';base64,');
      const base64Data = b64Idx !== -1 
        ? dataUrl.slice(b64Idx + 8) 
        : dataUrl.replace(/^data:[^,]*,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      await fs.promises.writeFile(filePath, buffer);
      try {
        const img = nativeImage.createFromDataURL(dataUrl);
        if (!img.isEmpty()) clipboard.writeImage(img);
      } catch (_) {}
      return { success: true, filePath };
    } catch (err) {
      console.error('saveImageAs error:', err);
      if (snipWindow && !snipWindow.isDestroyed()) {
        snipWindow.setAlwaysOnTop(true, 'screen-saver');
      }
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snip:quickSave', async (_event, params) => {
    try {
      const { app } = require('electron');
      let targetFolder = params?.folder;
      if (!targetFolder || !fs.existsSync(targetFolder)) {
        targetFolder = path.join(app.getPath('pictures') || app.getPath('desktop'), 'Vuno Screenshots');
      }
      if (!fs.existsSync(targetFolder)) {
        fs.mkdirSync(targetFolder, { recursive: true });
      }

      const defaultName = params?.defaultName || `Vuno_Snip_${Date.now()}.png`;
      const filePath = path.join(targetFolder, defaultName);

      const dataUrl = params?.dataUrl || '';
      const b64Idx = dataUrl.indexOf(';base64,');
      const base64Data = b64Idx !== -1 
        ? dataUrl.slice(b64Idx + 8) 
        : dataUrl.replace(/^data:[^,]*,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      await fs.promises.writeFile(filePath, buffer);
      try {
        const img = nativeImage.createFromDataURL(dataUrl);
        if (!img.isEmpty()) clipboard.writeImage(img);
      } catch (_) {}
      return { success: true, filePath };
    } catch (err) {
      console.error('quickSave error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('snip:showItemInFolder', (_event, filePath) => {
    try {
      if (filePath && fs.existsSync(filePath)) {
        shell.showItemInFolder(filePath);
        return true;
      }
    } catch (_) {}
    return false;
  });

  ipcMain.once('snip:completeSave', (_event, filePath) => {
    cleanup();
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (wasVisible) {
        mainWindow.show();
        mainWindow.focus();
      }
      if (filePath) {
        mainWindow.webContents.send('snip:saved', filePath);
      }
    }
  });

  ipcMain.once('snip:finishUpload', (_event, url) => {
    cleanup();
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (wasVisible) {
        mainWindow.show();
        mainWindow.focus();
      }
      if (url) {
        mainWindow.webContents.send('snip:uploaded', url);
      }
    }
  });

  ipcMain.once('snip:done', (_event, result) => {
    cleanup();

    if (result && result.dataUrl) {
      // Copy to clipboard
      try {
        const img = nativeImage.createFromDataURL(result.dataUrl);
        clipboard.writeImage(img);
      } catch (_) {}

      // Send cropped snippet to mainWindow
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send('snip:received', result);
      }
    } else {
      if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });

  ipcMain.once('snip:pin', (_event, result) => {
    cleanup();

    if (result && result.dataUrl) {
      const { createPinWindow } = require('./floating-pin.cjs');
      createPinWindow({
        dataUrl: result.dataUrl,
        title: 'Ekran Alıntısı',
        width: result.width || 480,
        height: result.height || 360
      }, mainWindow);
    }

    if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  ipcMain.once('snip:copy', (_event, result) => {
    cleanup();

    if (result && result.dataUrl) {
      try {
        const img = nativeImage.createFromDataURL(result.dataUrl);
        clipboard.writeImage(img);
      } catch (_) {}
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      if (wasVisible) {
        mainWindow.show();
        mainWindow.focus();
      }
      mainWindow.webContents.send('snip:copied');
    }
  });

  ipcMain.once('snip:cancel', () => {
    cleanup();
    if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// Emergency failsafe: If ANY uncaught exception occurs anywhere in main process,
// ensure the fullscreen snipWindow is immediately killed so Windows never locks up.
process.on('uncaughtException', (err) => {
  console.error('[Snipper Emergency Failsafe] Uncaught exception:', err);
  forceCleanupSnipper();
});

module.exports = {
  launchSnipper,
  forceCleanupSnipper,
};
