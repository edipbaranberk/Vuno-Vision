/**
 * Vuno Vision - Floating Reference Window (PureRef / Pin to Desktop Mode)
 * Keeps a sleek, borderless, draggable, resizable image floating on top of all windows.
 */

const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');

let pinnedWindows = new Set();

/**
 * Create a new floating pin window
 * @param {Object} params
 * @param {string} params.dataUrl - Image data URL or path
 * @param {string} [params.filePath] - Optional original file path
 * @param {string} [params.title] - Window title
 * @param {number} [params.width] - Initial width
 * @param {number} [params.height] - Initial height
 * @param {import('electron').BrowserWindow} mainWindow
 */
function createPinWindow(params, mainWindow) {
  if (!params || !params.dataUrl || params.dataUrl.length < 50) return null;

  const cursorPoint = screen.getCursorScreenPoint();
  const activeDisplay = screen.getDisplayNearestPoint(cursorPoint) || screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = activeDisplay.workArea;

  // Calculate reasonable dimensions
  let winWidth = params.width ? Math.min(params.width, screenWidth * 0.7) : 480;
  let winHeight = params.height ? Math.min(params.height, screenHeight * 0.7) : 360;
  if (winWidth < 200) winWidth = 320;
  if (winHeight < 150) winHeight = 240;

  let x = Math.round(cursorPoint.x - winWidth / 2);
  let y = Math.round(cursorPoint.y - winHeight / 2);

  // Clamp inside workArea
  x = Math.max(activeDisplay.workArea.x + 20, Math.min(x, activeDisplay.workArea.x + screenWidth - winWidth - 20));
  y = Math.max(activeDisplay.workArea.y + 20, Math.min(y, activeDisplay.workArea.y + screenHeight - winHeight - 20));

  const pinWin = new BrowserWindow({
    width: Math.round(winWidth),
    height: Math.round(winHeight),
    x,
    y,
    minWidth: 160,
    minHeight: 120,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    hasShadow: true,
    resizable: true,
    skipTaskbar: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, '../preload/pin-preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    }
  });

  pinnedWindows.add(pinWin);

  try {
    pinWin.setAlwaysOnTop(true, 'screen-saver');
  } catch (_) {
    pinWin.setAlwaysOnTop(true);
  }

  let pinHtmlPath = path.join(__dirname, '../renderer/pin.html');
  if (!fs.existsSync(pinHtmlPath)) {
    pinHtmlPath = path.join(__dirname, '../../dist/pin.html');
  }

  pinWin.loadFile(pinHtmlPath);

  let didShow = false;
  const showPin = () => {
    if (didShow || pinWin.isDestroyed()) return;
    didShow = true;
    clearTimeout(fallbackTimer);
    pinWin.show();
    pinWin.focus();
    pinWin.webContents.send('pin:init', {
      dataUrl: params.dataUrl,
      filePath: params.filePath || null,
      title: params.title || 'Referans Görsel',
      width: winWidth,
      height: winHeight
    });
  };

  pinWin.once('ready-to-show', showPin);
  pinWin.webContents.once('did-finish-load', showPin);
  const fallbackTimer = setTimeout(showPin, 1200);

  pinWin.on('closed', () => {
    clearTimeout(fallbackTimer);
    pinnedWindows.delete(pinWin);
  });

  return pinWin;
}

// Register IPC handlers once
let pinIpcRegistered = false;
function setupPinIPC(getMainWindow, onOpenInVision) {
  if (pinIpcRegistered) return;
  pinIpcRegistered = true;
  ipcMain.on('pin:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.close();
  });

  ipcMain.on('pin:setOpacity', (event, opacity) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && typeof opacity === 'number') {
      const val = Math.max(0.15, Math.min(1.0, opacity));
      win.setOpacity(val);
    }
  });

  ipcMain.on('pin:setClickThrough', (event, ignore) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
      if (ignore) {
        win.setIgnoreMouseEvents(true, { forward: true });
      } else {
        win.setIgnoreMouseEvents(false);
      }
    }
  });

  ipcMain.on('pin:openInVision', (event, filePath) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.close();

    const mainWin = getMainWindow ? getMainWindow() : null;
    if (mainWin && !mainWin.isDestroyed()) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.show();
      mainWin.focus();
      if (filePath) {
        if (typeof onOpenInVision === 'function') {
          onOpenInVision(filePath);
        } else {
          mainWin.webContents.send('file:openPath', filePath);
        }
      }
    }
  });
}

module.exports = {
  createPinWindow,
  setupPinIPC,
  pinnedWindows
};
