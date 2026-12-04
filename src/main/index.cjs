const { app, BrowserWindow, ipcMain, dialog, nativeImage, globalShortcut, shell, Tray, Menu, powerMonitor } = require('electron');
const fs = require('fs');
const path = require('path');

function dlog(msg) {
  if (process.env.VUNO_VISION_DEBUG) {
    try {
      const dbgPath = path.join(app.getPath('userData'), 'vuno_debug.log');
      fs.appendFileSync(dbgPath, `[${new Date().toISOString()}] ${msg}\n`);
    } catch (e) {}
  }
}

const { registerScheme, setupProtocolHandler, authorizeDirectory, authorizedDirectories } = require('./protocol.cjs');
const { scanDirectory, parseArgv, inspectFile, getDirectoryFileStats, partitionExistingFiles, pickSurvivorPath } = require('./file-system.cjs');
const { handleShowSaveDialog, handleSaveExportedFile, handleShowInFolder } = require('./export.cjs');
const { computeFileSha256, findExactDuplicates, handleSafeTrashFile } = require('./smart-gallery-backend.cjs');
const { handleRecognizeText } = require('./ocr-backend.cjs');
const {
  captureScreen,
  readClipboardImage,
  writeClipboardImage,
  registerContextMenu,
  unregisterContextMenu,
  isContextMenuRegistered,
  registerDefaultViewer,
  syncWindowsIntegrationIfNeeded,
  checkLivePhotoCompanion,
} = require('./windows-integration.cjs');
const { launchSnipper, forceCleanupSnipper } = require('./snipper.cjs');
const { uploadImage } = require('./uploader.cjs');
const { createPinWindow, setupPinIPC } = require('./floating-pin.cjs');
const { setupUpdaterIPC } = require('./updater.cjs');
const { setupAiPackIPC } = require('./ai-pack.cjs');

dlog('2. Modules required successfully.');

// Register custom privileged scheme before app ready
try {
  registerScheme();
  dlog('3. registerScheme completed.');
} catch (e) {
  dlog('ERROR in registerScheme: ' + e.message);
}

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
dlog('4. requestSingleInstanceLock returned: ' + gotTheLock);
if (!gotTheLock) {
  dlog('5. Lock NOT acquired. Calling app.quit().');
  app.quit();
} else {
  dlog('5. Lock ACQUIRED.');
  let mainWindow = null;
  let activeState = null;
  let galleryChain = Promise.resolve();
  let pendingFileToOpen = parseArgv(process.argv);

  function withGalleryLock(task) {
    const run = galleryChain.then(task, task);
    galleryChain = run.then(() => {}, () => {});
    return run;
  }

  function isMissingFileError(err) {
    return !!(err && (err.code === 'ENOENT' || /Dosya bulunamadı/i.test(err.message || '')));
  }

  function emptyGallery(directory) {
    return {
      current: null,
      currentIndex: -1,
      total: 0,
      files: [],
      directory: directory || null,
    };
  }

  function publishGallery(state) {
    activeState = state;
    watchGalleryDirectory(state?.directory || null);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('file:opened', activeState);
    }
    return activeState;
  }

  let dirWatcher = null;
  let watchTimer = null;
  let watchedDir = '';

  function stopGalleryWatch() {
    clearTimeout(watchTimer);
    watchTimer = null;
    if (dirWatcher) {
      try { dirWatcher.close(); } catch (_) {}
      dirWatcher = null;
    }
    watchedDir = '';
  }

  function watchGalleryDirectory(directory) {
    if (!directory) {
      stopGalleryWatch();
      return;
    }
    const resolved = path.resolve(directory);
    if (resolved === watchedDir && dirWatcher) return;
    stopGalleryWatch();
    watchedDir = resolved;
    try {
      dirWatcher = fs.watch(resolved, { persistent: false }, () => {
        clearTimeout(watchTimer);
        watchTimer = setTimeout(() => {
          withGalleryLock(() => refreshGalleryFromDisk()).catch(() => {});
        }, 350);
      });
      dirWatcher.on('error', () => stopGalleryWatch());
    } catch (_) {
      watchedDir = '';
    }
  }

  async function refreshGalleryFromDisk() {
    if (!activeState || !activeState.directory) return activeState;
    const previous = (activeState.files || []).map((file) => file.path.toLowerCase()).join('\n');
    const currentPath = activeState.current?.path;
    let anchor = currentPath;
    if (anchor) {
      try {
        await fs.promises.access(anchor);
      } catch (err) {
        if (err && err.code === 'ENOENT') anchor = null;
      }
    }
    if (!anchor) {
      return dropMissingFromGallery();
    }
    let state;
    try {
      state = await scanDirectory(anchor);
    } catch (err) {
      if (isMissingFileError(err)) return dropMissingFromGallery();
      return activeState;
    }
    const next = state.files.map((file) => file.path.toLowerCase()).join('\n');
    if (next === previous) return activeState;
    authorizeDirectory(state.directory);
    return publishGallery(state);
  }

  /**
   * Drop gallery entries whose files are gone.
   * Stays on the current image when it still exists. Otherwise opens the nearest survivor.
   * Missing files do not raise a user-facing error.
   */
  async function dropMissingFromGallery() {
    if (!activeState || !Array.isArray(activeState.files) || activeState.files.length === 0) {
      return activeState;
    }

    const previousFiles = activeState.files;
    const alive = await partitionExistingFiles(previousFiles);
    const unchanged = alive.length === previousFiles.length
      && alive.every((file, index) => file.path === previousFiles[index].path);
    if (unchanged) return activeState;

    const directory = activeState.directory || activeState.current?.dir || null;
    if (alive.length === 0) {
      return publishGallery(emptyGallery(directory));
    }

    const currentPath = activeState.current?.path || '';
    const currentSurvived = alive.some((file) => file.path.toLowerCase() === currentPath.toLowerCase());
    const fallbackPath = currentSurvived
      ? currentPath
      : pickSurvivorPath(previousFiles, alive.map((file) => file.path), activeState.currentIndex, 1);

    let inspected = currentSurvived ? activeState.current : null;
    if (!inspected || inspected.path.toLowerCase() !== String(fallbackPath).toLowerCase()) {
      const candidates = [];
      if (fallbackPath) candidates.push(fallbackPath);
      for (const file of alive) {
        if (!candidates.some((candidate) => candidate.toLowerCase() === file.path.toLowerCase())) {
          candidates.push(file.path);
        }
      }
      for (const candidate of candidates) {
        try {
          inspected = await inspectFile(candidate);
          break;
        } catch (err) {
          if (!isMissingFileError(err)) throw err;
          inspected = null;
        }
      }
    }

    if (!inspected) {
      return publishGallery(emptyGallery(directory));
    }

    const currentIndex = alive.findIndex((file) => file.path.toLowerCase() === inspected.path.toLowerCase());
    return publishGallery({
      current: inspected,
      currentIndex: currentIndex === -1 ? 0 : currentIndex,
      total: alive.length,
      files: alive,
      directory: inspected.dir || directory,
    });
  }
  let tray = null;
  let isQuitting = false;
  let appServicesRegistered = false;

  function createSystemTray() {
    if (tray && !tray.isDestroyed()) return;

    let iconPath = path.join(__dirname, '../../build/icon.ico');
    if (!fs.existsSync(iconPath)) {
      iconPath = path.join(process.resourcesPath, 'icon.ico');
    }
    if (!fs.existsSync(iconPath)) {
      iconPath = path.join(__dirname, '../../build/icon.png');
    }

    try {
      if (!fs.existsSync(iconPath)) return;
      let trayIcon = nativeImage.createFromPath(iconPath);
      if (trayIcon.isEmpty()) return;
      trayIcon = trayIcon.resize({ width: 16, height: 16 });

      tray = new Tray(trayIcon);
      tray.setToolTip('Vuno Vision - Ekran Kesici (PrtScn / Ctrl+Shift+S)');

      const contextMenu = Menu.buildFromTemplate([
        {
          label: '✂️ Ekranı Kes (PrtScn / Ctrl+Shift+S)',
          click: () => {
            launchSnipper(mainWindow);
          }
        },
        {
          label: '🖼️ Vuno Vision\'ı Aç',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              if (mainWindow.isMinimized()) mainWindow.restore();
              mainWindow.show();
              mainWindow.focus();
            }
          }
        },
        { type: 'separator' },
        {
          label: '❌ Tamamen Çıkış',
          click: () => {
            isQuitting = true;
            app.quit();
          }
        }
      ]);

      tray.setContextMenu(contextMenu);

      tray.on('click', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isVisible()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
          } else {
            mainWindow.show();
            mainWindow.focus();
          }
        }
      });

      tray.on('double-click', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
        }
      });
    } catch (err) {
      dlog('Warning creating system tray: ' + err.message);
    }
  }

  /**
   * Open a file and update the active gallery state
   * @param {string} targetPath 
   */
  async function loadFileAndDirectory(targetPath) {
    try {
      const state = await scanDirectory(targetPath);
      authorizeDirectory(state.directory);
      activeState = state;
      watchGalleryDirectory(state.directory);

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('file:opened', activeState);
      }
      return { success: true, state: activeState };
    } catch (err) {
      const resolved = path.resolve(targetPath);
      const inGallery = activeState?.files?.some((file) => file.path.toLowerCase() === resolved.toLowerCase());
      if (isMissingFileError(err) && inGallery) {
        const state = await dropMissingFromGallery();
        return { success: true, state, pruned: true };
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('file:error', {
          message: err.message,
          path: targetPath,
        });
      }
      return { success: false, error: err.message };
    }
  }

  function createWindow() {
    dlog('6. createWindow entered.');
    let iconPath = path.join(__dirname, '../../build/icon.ico');
    if (!fs.existsSync(iconPath)) {
      iconPath = path.join(process.resourcesPath, 'icon.ico');
    }
    dlog('7. iconPath resolved to: ' + iconPath + ' (exists: ' + fs.existsSync(iconPath) + ')');

    let appIcon = undefined;
    try {
      if (fs.existsSync(iconPath)) {
        appIcon = nativeImage.createFromPath(iconPath);
      }
    } catch (e) {
      dlog('Warning: nativeImage error: ' + e.message);
    }

    dlog('8. Instantiating BrowserWindow...');
    try {
      mainWindow = new BrowserWindow({
        width: 1240,
        height: 820,
        minWidth: 720,
        minHeight: 500,
        frame: false,
        titleBarStyle: 'hidden',
        backgroundMaterial: 'mica',
        backgroundColor: '#00000000',
        icon: appIcon || iconPath,
        show: false,
        webPreferences: {
          preload: path.join(__dirname, '../preload/index.cjs'),
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          webSecurity: true,
          spellcheck: false,
        },
      });
      dlog('9. BrowserWindow created! ID: ' + mainWindow.id);
    } catch (e) {
      dlog('CRITICAL ERROR creating BrowserWindow: ' + e.message + '\n' + e.stack);
      return;
    }


    // Register IPC handlers once across app lifetime (prevents duplicate-handler crash if window is recreated)
    if (!appServicesRegistered) {
      appServicesRegistered = true;

    // Window controls handlers
    ipcMain.handle('window:minimize', () => {
      if (mainWindow) mainWindow.minimize();
    });

    ipcMain.handle('window:maximize', () => {
      if (!mainWindow) return false;
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
        return false;
      } else {
        mainWindow.maximize();
        return true;
      }
    });

    ipcMain.handle('window:close', () => {
      try {
        if (!isQuitting && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.hide();
          return;
        }
      } catch (_) {}
      isQuitting = true;
      app.exit(0);
    });

    ipcMain.handle('window:isMaximized', () => {
      return mainWindow ? mainWindow.isMaximized() : false;
    });

    // System info handler
    ipcMain.handle('system:getInfo', () => {
      return {
        version: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
        node: process.versions.node,
        electron: process.versions.electron,
        chrome: process.versions.chrome,
      };
    });

    // File operation handlers
    ipcMain.handle('file:open', (_event, targetPath) => {
      return withGalleryLock(() => loadFileAndDirectory(targetPath));
    });

    ipcMain.handle('file:showOpenDialog', async () => {
      if (!mainWindow || mainWindow.isDestroyed()) return null;
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Görsel veya Kısa Video Seç',
        properties: ['openFile'],
        filters: [
          { name: 'Tüm Desteklenen Medya', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'ico', 'svg', 'heic', 'heif', 'tif', 'tiff', 'arw', 'cr2', 'cr3', 'nef', 'dng', 'raf', 'orf', 'rw2', 'pef', 'mp4', 'webm', 'mov'] },
          { name: 'Kamera RAW Dosyaları (*.arw, *.cr2, *.cr3, *.nef, *.dng, *.raf)', extensions: ['arw', 'cr2', 'cr3', 'nef', 'dng', 'raf', 'orf', 'rw2', 'pef'] },
          { name: 'Standart Görseller (*.jpg, *.png, *.gif, *.webp, *.heic)', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'avif', 'bmp', 'ico', 'tif', 'tiff'] },
          { name: 'Kısa Videolar (*.mp4, *.webm, *.mov)', extensions: ['mp4', 'webm', 'mov'] },
          { name: 'Tüm Dosyalar', extensions: ['*'] }
        ],
      });
      if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
        return await withGalleryLock(() => loadFileAndDirectory(result.filePaths[0]));
      }
      return null;
    });

    ipcMain.handle('file:getInitialState', () => {
      return activeState;
    });

    ipcMain.handle('file:navigate', (_event, direction) => withGalleryLock(async () => {
      if (!activeState || !activeState.files || activeState.files.length === 0) {
        return null;
      }

      let newIndex = activeState.currentIndex;
      const total = activeState.files.length;

      if (direction === 'next') {
        newIndex = (newIndex + 1) % total;
      } else if (direction === 'prev') {
        newIndex = (newIndex - 1 + total) % total;
      } else if (typeof direction === 'number') {
        if (direction >= 0 && direction < total) {
          newIndex = direction;
        }
      }

      const nextTarget = activeState.files[newIndex];
      if (!nextTarget) return null;

      try {
        const inspected = await inspectFile(nextTarget.path);
        activeState.current = inspected;
        activeState.currentIndex = newIndex;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('file:opened', activeState);
        }
        return activeState;
      } catch (err) {
        if (!isMissingFileError(err)) {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('file:error', {
              message: err.message,
              path: nextTarget.path,
            });
          }
          return null;
        }

        const previousFiles = activeState.files;
        const failedIndex = newIndex;
        const step = direction === 'prev' ? -1 : 1;
        const updated = await dropMissingFromGallery();
        if (!updated || !updated.current) return updated;

        // Arrow navigation should land on the next real image, not stay put.
        if (direction === 'next' || direction === 'prev') {
          const survivor = pickSurvivorPath(
            previousFiles,
            updated.files.map((file) => file.path),
            failedIndex,
            step
          );
          if (survivor && survivor.toLowerCase() !== updated.current.path.toLowerCase()) {
            try {
              const inspected = await inspectFile(survivor);
              const currentIndex = updated.files.findIndex((file) => file.path.toLowerCase() === inspected.path.toLowerCase());
              return publishGallery({
                ...updated,
                current: inspected,
                currentIndex: currentIndex === -1 ? 0 : currentIndex,
                total: updated.files.length,
                directory: inspected.dir || updated.directory,
              });
            } catch (survivorErr) {
              if (!isMissingFileError(survivorErr)) throw survivorErr;
            }
          }
        }

        return updated;
      }
    }));

    // Re-check the open gallery and remove files that were deleted on disk.
    ipcMain.handle('file:syncGallery', () => withGalleryLock(() => dropMissingFromGallery()));

    // Refresh active directory (e.g. after new file exported into current gallery)
    ipcMain.handle('file:refresh', () => withGalleryLock(async () => {
      if (activeState && activeState.current && activeState.current.path) {
        return await loadFileAndDirectory(activeState.current.path);
      }
      return null;
    }));

    // Export & Save As handlers
    ipcMain.handle('export:showSaveDialog', async (_event, options) => {
      return await handleShowSaveDialog(mainWindow, options);
    });

    ipcMain.handle('export:saveFile', async (_event, params) => {
      const res = await handleSaveExportedFile(params);
      if (res.success && res.savedPath) {
        authorizeDirectory(path.dirname(res.savedPath));
      }
      return res;
    });

    ipcMain.handle('export:showInFolder', async (_event, targetPath) => {
      return handleShowInFolder(targetPath);
    });

    ipcMain.handle('system:getDefaultSnipFolder', () => {
      try {
        const folder = path.join(app.getPath('pictures') || app.getPath('desktop'), 'Vuno Screenshots');
        if (!fs.existsSync(folder)) {
          fs.mkdirSync(folder, { recursive: true });
        }
        return folder;
      } catch (_) {
        return app.getPath('desktop');
      }
    });

    ipcMain.handle('folder:openInExplorer', async (_event, folderPath) => {
      try {
        if (folderPath && fs.existsSync(folderPath)) {
          await shell.openPath(folderPath);
          return true;
        }
      } catch (_) {}
      return false;
    });

    // Batch Converter folder and multi-file picker handlers
    ipcMain.handle('batch:selectFolder', async (_event, defaultPath) => {
      if (!mainWindow || mainWindow.isDestroyed()) return null;
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Dışa Aktarma Hedef Klasörünü Seçin',
        defaultPath: defaultPath || undefined,
        properties: ['openDirectory', 'createDirectory'],
      });
      if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
        authorizeDirectory(result.filePaths[0]);
        return result.filePaths[0];
      }
      return null;
    });

    ipcMain.handle('batch:selectFiles', async () => {
      if (!mainWindow || mainWindow.isDestroyed()) return null;
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Dönüştürülecek Görselleri Seçin',
        properties: ['openFile', 'multiSelections'],
        filters: [
          { name: 'Tüm Desteklenen Görseller', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'ico', 'svg', 'heic', 'heif', 'tif', 'tiff', 'arw', 'cr2', 'cr3', 'nef', 'dng', 'raf', 'orf', 'rw2', 'pef'] },
          { name: 'HEIC / HEIF Görseller', extensions: ['heic', 'heif'] },
          { name: 'Kamera RAW Dosyaları', extensions: ['arw', 'cr2', 'cr3', 'nef', 'dng', 'raf', 'orf', 'rw2', 'pef'] },
          { name: 'Tüm Dosyalar', extensions: ['*'] }
        ]
      });
      if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
        for (const fp of result.filePaths) {
          authorizeDirectory(path.dirname(fp));
        }
        return result.filePaths;
      }
      return null;
    });

    // Smart Gallery & Safe Recycle Bin Handlers
    ipcMain.handle('smartGallery:scanDirectoryFiles', async (_event, dirPath) => {
      try {
        const stats = await getDirectoryFileStats(dirPath);
        authorizeDirectory(stats.directory);
        return { success: true, ...stats };
      } catch (err) {
        return { success: false, error: err.message, directory: dirPath, files: [] };
      }
    });

    ipcMain.handle('smartGallery:findExactDuplicates', async (_event, files) => {
      try {
        const groups = await findExactDuplicates(files);
        return { success: true, groups };
      } catch (err) {
        return { success: false, error: err.message, groups: [] };
      }
    });

    ipcMain.handle('smartGallery:computeSha256', async (_event, filePath) => {
      try {
        const sha256 = await computeFileSha256(filePath);
        return { success: true, sha256 };
      } catch (err) {
        return { success: false, error: err.message };
      }
    });

    ipcMain.handle('smartGallery:trashFile', async (_event, targetPath) => {
      return await handleSafeTrashFile(targetPath, authorizedDirectories);
    });

    // Live Text / Windows Native OCR Handler
    ipcMain.handle('ocr:recognize', async (_event, params) => {
      try {
        const res = await handleRecognizeText(params);
        return { success: true, ...res };
      } catch (err) {
        return { success: false, error: err.message };
      }
    });

    // External URL Launcher
    ipcMain.handle('system:openExternal', async (_event, url) => {
      try {
        if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
          await shell.openExternal(url);
          return true;
        }
      } catch (e) {
        dlog('Error opening external URL: ' + e.message);
      }
      return false;
    });

    // Windows Integration, Screen Snipping, Clipboard & Live Photos
    ipcMain.handle('screen:capture', async () => {
      await launchSnipper(mainWindow);
      return { success: true };
    });

    ipcMain.handle('clipboard:read', () => {
      return readClipboardImage();
    });

    ipcMain.handle('clipboard:write', (_event, dataUrl) => {
      return writeClipboardImage(dataUrl);
    });

    ipcMain.handle('win:registerContextMenu', async () => {
      return await registerContextMenu();
    });

    ipcMain.handle('win:unregisterContextMenu', async () => {
      return await unregisterContextMenu();
    });

    ipcMain.handle('win:isContextMenuRegistered', async () => {
      return await isContextMenuRegistered();
    });

    ipcMain.handle('win:registerDefaultViewer', async () => {
      return await registerDefaultViewer();
    });

    ipcMain.handle('win:getStartup', () => {
      try {
        return app.getLoginItemSettings().openAtLogin;
      } catch (_) {
        return false;
      }
    });

    ipcMain.handle('win:setStartup', (_event, enabled) => {
      try {
        app.setLoginItemSettings({
          openAtLogin: Boolean(enabled),
          path: process.execPath,
          args: ['--hidden']
        });
        return app.getLoginItemSettings().openAtLogin;
      } catch (err) {
        dlog('Error setting startup: ' + err.message);
        return false;
      }
    });

    ipcMain.handle('livePhoto:check', (_event, imagePath) => {
      return checkLivePhotoCompanion(imagePath);
    });

    ipcMain.handle('image:upload', async (_event, dataUrl, filename) => {
      return await uploadImage(dataUrl, filename);
    });

    setupPinIPC(() => mainWindow, (filePath) => {
      withGalleryLock(() => loadFileAndDirectory(filePath)).catch(() => {});
    });
    setupUpdaterIPC(() => mainWindow);
    setupAiPackIPC(() => mainWindow);

    ipcMain.handle('file:copyToFolder', async (_event, filePaths, destDir) => {
      if (!Array.isArray(filePaths) || !destDir) return { success: false, copied: 0 };
      try {
        await fs.promises.mkdir(destDir, { recursive: true });
        let copied = 0;
        for (const src of filePaths) {
          if (!src || !fs.existsSync(src)) continue;
          const base = path.basename(src);
          let target = path.join(destDir, base);
          if (fs.existsSync(target)) {
            const ext = path.extname(base);
            const stem = base.slice(0, base.length - ext.length);
            target = path.join(destDir, `${stem}_${Date.now()}${ext}`);
          }
          await fs.promises.copyFile(src, target);
          copied++;
        }
        return { success: true, copied, destDir };
      } catch (err) {
        return { success: false, copied: 0, error: err.message };
      }
    });

    ipcMain.handle('pin:create', (_event, params) => {
      const pinWin = createPinWindow(params, mainWindow);
      return { success: Boolean(pinWin) };
    });

    // Register Global System Hotkeys for Screen Snipper (Works anywhere in Windows!)
    const registerGlobalShortcuts = (forceReregister = false) => {
      const shortcuts = ['Insert', 'CommandOrControl+Shift+S', 'PrintScreen'];
      for (const key of shortcuts) {
        try {
          if (forceReregister) {
            try { globalShortcut.unregister(key); } catch (_) {}
          }
          if (forceReregister || !globalShortcut.isRegistered(key)) {
            const ok = globalShortcut.register(key, () => {
              dlog(`Global shortcut triggered: ${key}`);
              launchSnipper(mainWindow);
            });
            dlog(`Registered global shortcut '${key}': ${ok}`);
          }
        } catch (e) {
          dlog(`Failed to register global shortcut '${key}': ${e.message}`);
        }
      }
    };

    registerGlobalShortcuts(false);
    try {
      powerMonitor.on('resume', () => setTimeout(() => registerGlobalShortcuts(true), 1200));
      powerMonitor.on('unlock-screen', () => setTimeout(() => registerGlobalShortcuts(true), 800));
    } catch (_) {}
    } // end if (!appServicesRegistered)

    mainWindow.on('maximize', () => {
      mainWindow?.webContents.send('window:stateChange', true);
    });

    mainWindow.on('unmaximize', () => {
      mainWindow?.webContents.send('window:stateChange', false);
    });

    // Load URL depending on environment
    const isDev = process.env.NODE_ENV === 'development';
    dlog('10. Loading app. isDev: ' + isDev);
    if (isDev) {
      mainWindow.loadURL('http://localhost:5173');
    } else {
      const htmlFile = path.join(__dirname, '../../dist/index.html');
      dlog('10. Loading file: ' + htmlFile);
      mainWindow.loadFile(htmlFile).then(() => {
        dlog('11. loadFile promise resolved.');
      }).catch(err => {
        dlog('CRITICAL: loadFile rejected: ' + err.message);
      });
    }

    mainWindow.webContents.on('did-fail-load', (e, code, desc, url) => {
      dlog('CRITICAL: did-fail-load: code=' + code + ' desc=' + desc + ' url=' + url);
    });

    mainWindow.webContents.on('render-process-gone', (e, details) => {
      dlog('CRITICAL: render-process-gone: ' + JSON.stringify(details));
    });

    mainWindow.webContents.on('console-message', (e, lvl, msg, line, src) => {
      dlog('RENDERER: ' + msg + ' (' + src + ':' + line + ')');
    });

    mainWindow.once('ready-to-show', async () => {
      const startHidden = process.argv.includes('--hidden') || (app.getLoginItemSettings && app.getLoginItemSettings().wasOpenedAsHidden);
      if (!startHidden) {
        dlog('12. ready-to-show fired! Showing window...');
        mainWindow.show();
        mainWindow.focus();
      } else {
        dlog('12. ready-to-show fired! Starting hidden in System Tray.');
      }
      dlog('Window state: visible=' + mainWindow.isVisible() + ' minimized=' + mainWindow.isMinimized() + ' bounds=' + JSON.stringify(mainWindow.getBounds()));

      // If a file was passed via argv on startup, load it now
      if (pendingFileToOpen) {
        await loadFileAndDirectory(pendingFileToOpen);
      }

      if (process.env.TEST_SMOKE === '1') {
        console.log('SMOKE_TEST: Window successfully created and ready-to-show!');
        if (activeState && activeState.current) {
          console.log(`SMOKE_TEST: Active file loaded -> ${activeState.current.name} [Index: ${activeState.currentIndex + 1}/${activeState.total}] in ${activeState.directory}`);
        }
        setTimeout(() => {
          console.log('SMOKE_TEST: Gracefully shutting down.');
          isQuitting = true;
          app.quit();
        }, 1500);
      }
    });

    // Safety fallback: if ready-to-show is delayed, force show after 800ms
    setTimeout(() => {
      const startHidden = process.argv.includes('--hidden') || (app.getLoginItemSettings && app.getLoginItemSettings().wasOpenedAsHidden);
      if (!startHidden && mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
        dlog('FALLBACK: ready-to-show timed out, forcing mainWindow.show()');
        mainWindow.show();
        mainWindow.focus();
      }
    }, 800);

    createSystemTray();

    mainWindow.on('close', (e) => {
      if (!isQuitting) {
        e.preventDefault();
        mainWindow.hide();
        return false;
      }
    });

    mainWindow.on('closed', () => {
      mainWindow = null;
      if (isQuitting) {
        app.exit(0);
      }
    });
  }

  // Second instance request: bring window to front or recreate if closed
  app.on('second-instance', async (_event, commandLine) => {
    dlog('second-instance event received! commandLine: ' + JSON.stringify(commandLine));
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();

      const newFilePath = parseArgv(commandLine);
      if (newFilePath) {
        await loadFileAndDirectory(newFilePath);
      }
    } else {
      dlog('second-instance: mainWindow was destroyed/null. Recreating window...');
      const newFilePath = parseArgv(commandLine);
      if (newFilePath) pendingFileToOpen = newFilePath;
      createWindow();
    }
  });

  app.whenReady().then(() => {
    dlog('app.whenReady() triggered! Initializing protocol and window...');
    try {
      app.setAppUserModelId('com.vunosoftware.vunovision');
    } catch (_) {}
    if (app.isPackaged) {
      syncWindowsIntegrationIfNeeded(process.execPath).catch(() => {});
    }
    setupProtocolHandler();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('will-quit', () => {
    try {
      forceCleanupSnipper();
      globalShortcut.unregisterAll();
      if (tray && !tray.isDestroyed()) {
        tray.destroy();
        tray = null;
      }
    } catch (_) {}
  });

  app.on('window-all-closed', () => {
    if (isQuitting) {
      app.exit(0);
    }
  });
}
