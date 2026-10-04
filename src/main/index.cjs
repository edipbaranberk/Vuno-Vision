const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { registerScheme, setupProtocolHandler, authorizeDirectory } = require('./protocol.cjs');
const { scanDirectory, parseArgv, inspectFile } = require('./file-system.cjs');
const { handleShowSaveDialog, handleSaveExportedFile, handleShowInFolder } = require('./export.cjs');

// Register custom privileged scheme before app ready
registerScheme();

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  let mainWindow = null;
  let activeState = null;
  let pendingFileToOpen = parseArgv(process.argv);

  /**
   * Open a file and update the active gallery state
   * @param {string} targetPath 
   */
  async function loadFileAndDirectory(targetPath) {
    try {
      const state = await scanDirectory(targetPath);
      authorizeDirectory(state.directory);
      activeState = state;

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('file:opened', activeState);
      }
      return { success: true, state: activeState };
    } catch (err) {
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
    mainWindow = new BrowserWindow({
      width: 1240,
      height: 820,
      minWidth: 720,
      minHeight: 500,
      frame: false,
      titleBarStyle: 'hidden',
      backgroundMaterial: 'mica',
      backgroundColor: '#00000000',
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
      if (mainWindow) mainWindow.close();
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
    ipcMain.handle('file:open', async (_event, targetPath) => {
      return await loadFileAndDirectory(targetPath);
    });

    ipcMain.handle('file:showOpenDialog', async () => {
      if (!mainWindow || mainWindow.isDestroyed()) return null;
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Görsel Seç',
        properties: ['openFile'],
        filters: [
          { name: 'Tüm Desteklenen Görseller', extensions: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'bmp', 'ico', 'svg', 'heic', 'heif'] },
        ],
      });
      if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
        return await loadFileAndDirectory(result.filePaths[0]);
      }
      return null;
    });

    ipcMain.handle('file:getInitialState', () => {
      return activeState;
    });

    ipcMain.handle('file:navigate', async (_event, direction) => {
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
      if (nextTarget) {
        try {
          const inspected = await inspectFile(nextTarget.path);
          activeState.current = inspected;
          activeState.currentIndex = newIndex;
          mainWindow?.webContents.send('file:opened', activeState);
          return activeState;
        } catch (err) {
          mainWindow?.webContents.send('file:error', {
            message: err.message,
            path: nextTarget.path,
          });
        }
      }
      return null;
    });

    // Refresh active directory (e.g. after new file exported into current gallery)
    ipcMain.handle('file:refresh', async () => {
      if (activeState && activeState.current && activeState.current.path) {
        return await loadFileAndDirectory(activeState.current.path);
      }
      return null;
    });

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

    mainWindow.on('maximize', () => {
      mainWindow?.webContents.send('window:stateChange', true);
    });

    mainWindow.on('unmaximize', () => {
      mainWindow?.webContents.send('window:stateChange', false);
    });

    // Load URL depending on environment
    const isDev = process.env.NODE_ENV === 'development';
    if (isDev) {
      mainWindow.loadURL('http://localhost:5173');
    } else {
      mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
    }

    mainWindow.once('ready-to-show', async () => {
      mainWindow.show();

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
          app.quit();
        }, 1500);
      }
    });

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  }

  // Second instance request: bring window to front and open requested file
  app.on('second-instance', async (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();

      const newFilePath = parseArgv(commandLine);
      if (newFilePath) {
        await loadFileAndDirectory(newFilePath);
      }
    }
  });

  app.whenReady().then(() => {
    setupProtocolHandler();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
