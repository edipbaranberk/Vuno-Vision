/**
 * Test full launchSnipper interaction & logs
 */
const { app, BrowserWindow } = require('electron');

app.whenReady().then(async () => {
  const dummy = new BrowserWindow({ show: false });
  const snipper = require('../src/main/snipper.cjs');

  await snipper.launchSnipper(dummy);
  const win = BrowserWindow.getAllWindows().find(w => w !== dummy);

  if (!win) {
    console.error('snipWindow not created!');
    process.exit(1);
  }

  win.webContents.on('console-message', (e, level, message, line, sourceId) => {
    console.log(`[SNIP CONSOLE ${level}]: ${message} (${sourceId}:${line})`);
  });

  console.log('snipWindow created, bounds:', win.getBounds());
  console.log('snipWindow visible:', win.isVisible());

  // Wait 1.5 seconds for initialization
  await new Promise(r => setTimeout(r, 1500));

  // Check in renderer whether canvas and elements are loaded
  const state = await win.webContents.executeJavaScript(`
    (() => {
      const c = document.getElementById('bg-canvas');
      const loupe = document.getElementById('loupe-container');
      const banner = document.getElementById('hint-banner');
      const bar = document.getElementById('actions-bar');
      return {
        canvasWidth: c ? c.width : 0,
        canvasHeight: c ? c.height : 0,
        loupeExists: !!loupe,
        bannerExists: !!banner,
        actionsBarExists: !!bar,
        bodyCursor: window.getComputedStyle(document.body).cursor
      };
    })()
  `);

  console.log('Renderer state:', state);

  win.destroy();
  app.quit();
});
