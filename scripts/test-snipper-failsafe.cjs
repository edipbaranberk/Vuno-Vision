/**
 * Test Snipper IPC & Failsafe:
 * Ensures snipper loads without throwing ReferenceError or uncaught exceptions
 */

const { app } = require('electron');
const path = require('path');

app.whenReady().then(async () => {
  console.log('Testing snipper module import and syntax...');
  try {
    const snipper = require('../src/main/snipper.cjs');
    if (typeof snipper.launchSnipper !== 'function') {
      throw new Error('launchSnipper is not a function');
    }
    console.log('✓ snipper.cjs loaded without syntax or reference errors.');
    app.quit();
  } catch (err) {
    console.error('FAIL:', err);
    process.exit(1);
  }
});
