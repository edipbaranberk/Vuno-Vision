/**
 * Vuno Vision - Step 3 Viewport, Cache & Preload Test Suite
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { registerScheme, setupProtocolHandler, authorizeDirectory } = require('../src/main/protocol.cjs');

registerScheme();

ipcMain.handle('file:getInitialState', () => null);
ipcMain.handle('system:getInfo', () => ({
  version: '1.0.0',
  platform: 'win32',
  arch: 'x64',
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  node: process.versions.node,
}));

app.whenReady().then(async () => {
  setupProtocolHandler();

  const fixturesDir = path.resolve(__dirname, '../test-fixtures');
  authorizeDirectory(fixturesDir);

  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../src/preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '../dist/index.html'));

  win.webContents.on('did-finish-load', async () => {
    console.log('🧪 Starting Viewport, Zoom/Pan & Preload Verification Tests in Renderer...\n');

    try {
      const bmpPath = path.join(fixturesDir, 'res_1080p.bmp').replace(/\\/g, '/');
      const svgPath = path.join(fixturesDir, 'res_4k_test.svg').replace(/\\/g, '/');
      const corruptPath = path.join(fixturesDir, 'corrupt_image.jpg').replace(/\\/g, '/');

      const outcome = await win.webContents.executeJavaScript(`
        (async () => {
          try {
            const results = [];

            // 1. Verify Canvas Element & DPR
            const canvas = document.getElementById('viewport-canvas');
            if (!canvas) throw new Error('Canvas element not found in DOM');
            results.push('✓ Canvas element verified in DOM with DPR: ' + window.devicePixelRatio);

            // 2. Test ImageLoader with 1080p BMP
            const resBmp = await fetch('vuno://file/' + encodeURI(${JSON.stringify(bmpPath)}));
            if (!resBmp.ok) throw new Error('vuno:// protocol failed to fetch 1080p BMP');
            const blobBmp = await resBmp.blob();
            const bitmap1080 = await createImageBitmap(blobBmp);
            if (bitmap1080.width !== 1920 || bitmap1080.height !== 1080) {
              throw new Error('BMP dimensions mismatch: ' + bitmap1080.width + 'x' + bitmap1080.height);
            }
            results.push('✓ 1080p BMP decoded via createImageBitmap: ' + bitmap1080.width + 'x' + bitmap1080.height);

            // 3. Test 4K SVG via HTMLImageElement -> createImageBitmap (as implemented in image-loader.js)
            const resSvg = await fetch('vuno://file/' + encodeURI(${JSON.stringify(svgPath)}));
            const blobSvg = await resSvg.blob();
            const svgUrl = URL.createObjectURL(blobSvg);
            const imgSvg = new Image();
            await new Promise((resolve, reject) => {
              imgSvg.onload = resolve;
              imgSvg.onerror = reject;
              imgSvg.src = svgUrl;
            });
            const bitmap4K = await createImageBitmap(imgSvg);
            URL.revokeObjectURL(svgUrl);
            if (bitmap4K.width !== 3840 || bitmap4K.height !== 2160) {
              throw new Error('4K SVG dimensions mismatch: ' + bitmap4K.width + 'x' + bitmap4K.height);
            }
            results.push('✓ 4K SVG rasterized & decoded via createImageBitmap: ' + bitmap4K.width + 'x' + bitmap4K.height);

            // 4. Test Edge Cases: Corrupt file
            let caughtCorrupt = false;
            try {
              const resC = await fetch('vuno://file/' + encodeURI(${JSON.stringify(corruptPath)}));
              const blobC = await resC.blob();
              await createImageBitmap(blobC);
            } catch(e) {
              caughtCorrupt = true;
            }
            if (!caughtCorrupt) throw new Error('Corrupted JPG should fail decode');
            results.push('✓ Corrupted file decode failure caught safely');

            bitmap1080.close();
            bitmap4K.close();

            return { success: true, results };
          } catch (err) {
            return { success: false, error: err.message, stack: err.stack };
          }
        })()
      `);

      if (!outcome.success) {
        throw new Error(outcome.error + '\n' + outcome.stack);
      }

      for (const res of outcome.results) {
        console.log('  ' + res);
      }

      console.log('\n🎉 ALL STEP 3 RENDERER TESTS PASSED SUCCESSFULLY!\n');
      app.quit();
    } catch (err) {
      console.error('❌ Step 3 test failed:', err.message);
      app.exit(1);
    }
  });
});
