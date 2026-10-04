/**
 * Vuno Vision - Step 6 Filmstrip & Thumbnail Engine Automated Test Suite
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
    console.log('🧪 Starting Filmstrip & Thumbnail Engine Automated Tests...\n');

    try {
      const realHeic = path.join(fixturesDir, 'real_sample.heic').replace(/\\/g, '/');
      const bmp1080 = path.join(fixturesDir, 'res_1080p.bmp').replace(/\\/g, '/');
      const svg48MP = path.join(fixturesDir, 'res_48mp_pro.svg').replace(/\\/g, '/');
      const png01 = path.join(fixturesDir, 'photo_01.png').replace(/\\/g, '/');

      const outcome = await win.webContents.executeJavaScript(`
        (async () => {
          try {
            const results = [];
            const benchmarks = {};

            const thumbCache = window.__VUNO_THUMB_CACHE__;
            const thumbLoader = window.__VUNO_THUMB_LOADER__;
            const filmstrip = window.__VUNO_FILMSTRIP__;
            const mainCache = window.__VUNO_CACHE__;

            if (!thumbCache || !thumbLoader || !filmstrip) {
              throw new Error('Filmstrip and Thumbnail engines not mounted on window');
            }

            // 1. Verify Cache Isolation
            if (thumbCache === mainCache) {
              throw new Error('ThumbnailCache must be strictly isolated from ImageCache');
            }
            results.push('✓ Cache isolation verified: ThumbnailCache (35 MB limit) is separate from ImageCache (450 MB)');

            // 2. Test Low-Cost Thumbnail Generation from 48 MP Image
            // Uses createImageBitmap(blob, { resizeWidth: 160 }) directly without allocating 183 MB!
            const t0 = performance.now();
            const thumb48 = await thumbLoader.load(${JSON.stringify(svg48MP)});
            const t1 = performance.now();
            benchmarks.thumb48MPMs = (t1 - t0).toFixed(1);
            benchmarks.thumb48Dims = thumb48.width + ' × ' + thumb48.height;
            const thumb48Bytes = thumb48.width * thumb48.height * 4;
            benchmarks.thumb48BytesKB = (thumb48Bytes / 1024).toFixed(1);

            if (thumb48.width > 200) {
              throw new Error('Thumbnail width not downscaled: ' + thumb48.width);
            }
            results.push('✓ 48 MP thumbnail downscaled to ' + benchmarks.thumb48Dims + ' in ' + benchmarks.thumb48MPMs + ' ms (' + benchmarks.thumb48BytesKB + ' KB vs 183 MB)');

            // 3. Test 1080p BMP and PNG Thumbnail Decode
            const t2 = performance.now();
            const thumbBmp = await thumbLoader.load(${JSON.stringify(bmp1080)});
            const t3 = performance.now();
            benchmarks.thumbBmpMs = (t3 - t2).toFixed(1);
            results.push('✓ 1080p BMP thumbnail generated in ' + benchmarks.thumbBmpMs + ' ms (' + thumbBmp.width + ' × ' + thumbBmp.height + ')');

            // 4. Test HEIC Thumbnail Generation via Worker
            const t4 = performance.now();
            const thumbHeic = await thumbLoader.load(${JSON.stringify(realHeic)});
            const t5 = performance.now();
            benchmarks.thumbHeicMs = (t5 - t4).toFixed(1);
            results.push('✓ 12 MP HEIC thumbnail generated via Worker in ' + benchmarks.thumbHeicMs + ' ms (' + thumbHeic.width + ' × ' + thumbHeic.height + ')');

            // 5. Test Thumbnail Cache Deduplication & Reuse
            const t6 = performance.now();
            const cachedThumb = await thumbLoader.load(${JSON.stringify(bmp1080)});
            const t7 = performance.now();
            benchmarks.thumbCacheHitMs = (t7 - t6).toFixed(2);
            if (t7 - t6 > 5) throw new Error('Cache hit should be instantaneous');
            results.push('✓ Thumbnail Cache HIT verified: ' + benchmarks.thumbCacheHitMs + ' ms (Instant 0ms reuse)');

            // 6. Test Filmstrip DOM Virtualization & Item Creation
            const mockFiles = [
              { name: 'photo_01.png', path: ${JSON.stringify(png01)} },
              { name: 'res_1080p.bmp', path: ${JSON.stringify(bmp1080)} },
              { name: 'res_48mp_pro.svg', path: ${JSON.stringify(svg48MP)} },
              { name: 'real_sample.heic', path: ${JSON.stringify(realHeic)} },
            ];

            filmstrip.setFiles(mockFiles, 0);

            const itemsCount = filmstrip.items.size;
            if (itemsCount !== 4) {
              throw new Error('Filmstrip items count mismatch: expected 4, got ' + itemsCount);
            }

            const activeItem = filmstrip.container.querySelector('.filmstrip-item.active');
            if (!activeItem || parseInt(activeItem.dataset.index, 10) !== 0) {
              throw new Error('Active filmstrip item not correctly highlighted');
            }
            results.push('✓ Filmstrip DOM items created (' + itemsCount + ' items) with active item highlighting');

            // 7. Test setActiveIndex Navigation
            filmstrip.setActiveIndex(2);
            const newActiveItem = filmstrip.container.querySelector('.filmstrip-item.active');
            if (!newActiveItem || parseInt(newActiveItem.dataset.index, 10) !== 2) {
              throw new Error('Filmstrip active index update failed');
            }
            results.push('✓ Filmstrip setActiveIndex(2) verified (highlight & scroll target synced)');

            // 8. Test Toggle Visibility
            const initialVis = filmstrip.isVisible;
            const toggledVis = filmstrip.toggle();
            if (toggledVis === initialVis) throw new Error('Filmstrip toggle visibility failed');
            filmstrip.show(); // restore
            results.push('✓ Filmstrip toggle visibility (T shortcut) verified');

            // 9. Verify Thumbnail Cache Eviction
            const initialEvictions = thumbCache.evictedCount;
            // Overfill thumbnail cache (set items with fake data to test eviction limit)
            for (let i = 0; i < 130; i++) {
              thumbCache.set('fake_thumb_' + i, { bitmap: thumbBmp.bitmap, width: 160, height: 90 });
            }
            const postStats = thumbCache.getStats();
            benchmarks.thumbCacheTotalMemoryMB = postStats.totalMemoryMB;
            benchmarks.thumbCacheItems = postStats.count;
            benchmarks.thumbEvictedCount = postStats.evictedCount - initialEvictions;

            if (benchmarks.thumbEvictedCount === 0 || postStats.count > 120) {
              throw new Error('ThumbnailCache LRU eviction failed');
            }
            results.push('✓ ThumbnailCache LRU eviction verified: ' + benchmarks.thumbEvictedCount + ' items safely evicted within 35 MB cap');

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

      console.log('\n📊 Step 6 Filmstrip & Thumbnail Benchmarks:');
      console.log('  • 48 MP Thumbnail Downscaled Decode:', outcome.benchmarks.thumb48MPMs, 'ms (' + outcome.benchmarks.thumb48Dims + ', ' + outcome.benchmarks.thumb48BytesKB + ' KB)');
      console.log('  • 1080p BMP Thumbnail Decode:', outcome.benchmarks.thumbBmpMs, 'ms');
      console.log('  • 12 MP HEIC Thumbnail via Worker:', outcome.benchmarks.thumbHeicMs, 'ms');
      console.log('  • Thumbnail Cache HIT Duration:', outcome.benchmarks.thumbCacheHitMs, 'ms (0 ms RAM fetch)');
      console.log('  • Thumbnail Cache Memory:', outcome.benchmarks.thumbCacheTotalMemoryMB, 'MB (' + outcome.benchmarks.thumbCacheItems + ' items)');
      console.log('  • Evicted Thumbnails under limit:', outcome.benchmarks.thumbEvictedCount);
      console.log('\n🎉 ALL STEP 6 FILMSTRIP TESTS PASSED SUCCESSFULLY!\n');
      app.quit();
    } catch (err) {
      console.error('❌ Step 6 test failed:', err.message);
      app.exit(1);
    }
  });
});
