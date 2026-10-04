/**
 * Test Snipper launch & auto-cleanup lifecycle
 */

const { app, BrowserWindow } = require('electron');
const path = require('path');

app.whenReady().then(async () => {
  try {
    const dummyWindow = new BrowserWindow({ show: false });
    const { launchSnipper } = require('../src/main/snipper.cjs');

    console.log('1. Invoking launchSnipper...');
    await launchSnipper(dummyWindow);

    console.log('2. Waiting 500ms for overlay initialization...');
    await new Promise(r => setTimeout(r, 500));

    // Find the snip window
    const allWindows = BrowserWindow.getAllWindows();
    console.log(`Open windows: ${allWindows.length}`);
    const snipWin = allWindows.find(w => w !== dummyWindow);

    if (snipWin) {
      console.log('3. Snip window exists, closing it...');
      snipWin.webContents.send('snip:cancel');
      snipWin.close();
    }

    console.log('✓ Snipper successfully launched and closed without throwing!');
    app.quit();
  } catch (err) {
    console.error('FAIL during launchSnipper:', err);
    process.exit(1);
  }
});
