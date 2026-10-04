/**
 * Vuno Vision - Step 4 HEIC/HEIF Web Worker Automated Test Suite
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
    console.log('🧪 Starting HEIC/HEIF Web Worker Automated Test Suite...\n');

    try {
      const realHeic = path.join(fixturesDir, 'real_sample.heic').replace(/\\/g, '/');
      const realHeif = path.join(fixturesDir, 'real_sample.heif').replace(/\\/g, '/');
      const corruptHeic = path.join(fixturesDir, 'corrupt_image.heic').replace(/\\/g, '/');
      const emptyHeic = path.join(fixturesDir, 'empty.heic').replace(/\\/g, '/');
      const nativePng = path.join(fixturesDir, 'photo_01.png').replace(/\\/g, '/');

      const outcome = await win.webContents.executeJavaScript(`
        (async () => {
          try {
            const results = [];
            const benchmarks = {};

            const loader = window.__VUNO_LOADER__;
            if (!loader) throw new Error('ImageLoader not mounted on window');

            // 1. First HEIC Decode (Cold Worker & WASM Init)
            const t0 = performance.now();
            const heic1 = await loader.load(${JSON.stringify(realHeic)});
            const t1 = performance.now();
            benchmarks.firstDecodeMs = (t1 - t0).toFixed(1);

            if (!heic1 || !heic1.bitmap || heic1.width !== 3992 || heic1.height !== 2992) {
              throw new Error('HEIC 1 decode output invalid: ' + (heic1 ? heic1.width + 'x' + heic1.height : 'null'));
            }
            results.push('✓ 1st HEIC decoded via WASM Worker in ' + benchmarks.firstDecodeMs + ' ms (' + heic1.width + ' × ' + heic1.height + ')');

            // 2. Second HEIF Decode (Warm Worker)
            const t2 = performance.now();
            const heif2 = await loader.load(${JSON.stringify(realHeif)});
            const t3 = performance.now();
            benchmarks.secondDecodeMs = (t3 - t2).toFixed(1);

            if (!heif2 || !heif2.bitmap || heif2.width !== 3992 || heif2.height !== 2992) {
              throw new Error('HEIF 2 decode output invalid: ' + (heif2 ? heif2.width + 'x' + heif2.height : 'null'));
            }
            results.push('✓ 2nd HEIF decoded via warm Worker in ' + benchmarks.secondDecodeMs + ' ms (' + heif2.width + ' × ' + heif2.height + ')');

            // 3. Test Canvas Drawing with decoded HEIC ImageBitmap
            const canvas = document.getElementById('viewport-canvas');
            const ctx = canvas.getContext('2d');
            ctx.drawImage(heic1.bitmap, 0, 0, 300, 200);
            results.push('✓ Decoded HEIC ImageBitmap rendered on Canvas Viewport successfully');

            // 4. Test In-flight Deduplication (Calling load twice simultaneously)
            const p1 = loader.load(${JSON.stringify(realHeic)});
            const p2 = loader.load(${JSON.stringify(realHeic)});
            if (p1 !== p2) {
              throw new Error('Deduplication failed: in-flight promises must be identical');
            }
            await Promise.all([p1, p2]);
            results.push('✓ Duplicate HEIC decode prevention verified (Single promise returned)');

            // 5. Test AbortController Cancellation
            const controller = new AbortController();
            controller.abort(); // pre-aborted
            let caughtAbort = false;
            try {
              await loader.load(${JSON.stringify(realHeic)}, controller.signal);
            } catch (err) {
              if (err.name === 'AbortError' || err.message.includes('iptal')) {
                caughtAbort = true;
              }
            }
            if (!caughtAbort) {
              throw new Error('AbortController failed to cancel decode');
            }
            results.push('✓ AbortController cancellation verified without crashing');

            // 6. Test Corrupt HEIC (No crash, caught error)
            let caughtCorrupt = false;
            try {
              await loader.load(${JSON.stringify(corruptHeic)});
            } catch (e) {
              caughtCorrupt = true;
            }
            if (!caughtCorrupt) throw new Error('Corrupted HEIC did not throw error');
            results.push('✓ Corrupted HEIC handled safely without crash');

            // 7. Test Empty HEIC (No crash, caught error)
            let caughtEmpty = false;
            try {
              await loader.load(${JSON.stringify(emptyHeic)});
            } catch (e) {
              caughtEmpty = true;
            }
            if (!caughtEmpty) throw new Error('Empty HEIC did not throw error');
            results.push('✓ Empty HEIC handled safely without crash');

            // 8. Test Native PNG (Zero regression on standard formats)
            const nativeData = await loader.load(${JSON.stringify(nativePng)});
            if (!nativeData || !nativeData.bitmap) {
              throw new Error('Native PNG decode regression');
            }
            results.push('✓ Native PNG decode verified (Zero regression on standard pipeline)');

            // Cleanup bitmaps
            heic1.bitmap.close();
            heif2.bitmap.close();
            nativeData.bitmap.close();

            return { success: true, results, benchmarks };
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

      console.log('\n📊 Step 4 Performance Benchmarks:');
      console.log('  • First HEIC Decode (with WASM Worker init):', outcome.benchmarks.firstDecodeMs, 'ms');
      console.log('  • Second HEIC Decode (warm WASM Worker):', outcome.benchmarks.secondDecodeMs, 'ms');
      console.log('\n🎉 ALL STEP 4 HEIC/HEIF TESTS PASSED SUCCESSFULLY!\n');
      app.quit();
    } catch (err) {
      console.error('❌ Step 4 test failed:', err.message);
      app.exit(1);
    }
  });
});
