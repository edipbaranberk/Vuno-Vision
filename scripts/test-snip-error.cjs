const { app, BrowserWindow } = require('electron');
const path = require('path');

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../src/preload/snip-preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    }
  });

  win.webContents.on('console-message', (e, level, message, line, sourceId) => {
    console.log(`[CONSOLE ${level}]: ${message} (${sourceId}:${line})`);
  });

  win.webContents.on('preload-error', (e, preloadPath, error) => {
    console.error(`[PRELOAD ERROR]: ${preloadPath}:`, error);
  });

  win.webContents.on('did-fail-load', (e, code, desc, url) => {
    console.error(`[FAIL LOAD]: ${code} ${desc} ${url}`);
  });

  console.log('Loading src/renderer/snip.html...');
  await win.loadFile(path.join(__dirname, '../src/renderer/snip.html'));

  try {
    const res = await win.webContents.executeJavaScript('1 + 1');
    console.log('executeJavaScript success:', res);
  } catch (err) {
    console.error('executeJavaScript error:', err);
  }

  app.quit();
});
