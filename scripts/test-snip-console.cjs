/**
 * Diagnostic test to capture console errors and did-fail-load in snipWindow
 */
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
    console.log(`[RENDERER CONSOLE ${level}]: ${message} (${sourceId}:${line})`);
  });

  win.webContents.on('did-fail-load', (e, code, desc, url) => {
    console.error(`[DID FAIL LOAD]: code=${code} desc=${desc} url=${url}`);
  });

  const snipHtmlPath = path.join(__dirname, '../dist/snip.html');
  const srcSnipHtmlPath = path.join(__dirname, '../src/renderer/snip.html');

  console.log('Testing dist/snip.html...');
  await win.loadFile(snipHtmlPath);
  await new Promise(r => setTimeout(r, 1000));

  console.log('\nTesting src/renderer/snip.html...');
  await win.loadFile(srcSnipHtmlPath);
  await new Promise(r => setTimeout(r, 1000));

  app.quit();
});
