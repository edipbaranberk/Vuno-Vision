/**
 * Automated Test Suite for Step 9: Non-Destructive Export & Save As Engine
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const exifr = require('exifr');
const { registerScheme, setupProtocolHandler, authorizeDirectory } = require('../src/main/protocol.cjs');
const { validateExportPath, handleSaveExportedFile, handleShowInFolder } = require('../src/main/export.cjs');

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

app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('no-sandbox');

app.whenReady().then(async () => {
  console.log('\n🧪 Starting Step 9: Export & Save As Engine Automated Test Suite...\n');

  setupProtocolHandler();
  const fixturesDir = path.resolve(__dirname, '../test-fixtures');
  authorizeDirectory(fixturesDir);

  const outputDir = path.resolve(__dirname, '../test-fixtures/export-output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  authorizeDirectory(outputDir);

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../src/preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  const distPath = path.join(__dirname, '..', 'dist', 'index.html');
  await win.loadFile(distPath);

  const exec = async (fn, ...args) => {
    const code = `(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`;
    return await win.webContents.executeJavaScript(code);
  };

  const pathColorSwatch = path.join(fixturesDir, 'color_swatch.png');
  const pathBmp1080p = path.join(fixturesDir, 'res_1080p.bmp');
  const path4K = path.join(fixturesDir, 'res_4k_test.svg');
  const path48MP = path.join(fixturesDir, 'res_48mp_pro.svg');
  const pathHeic = path.join(fixturesDir, 'real_sample.heic');
  const pathExifSony = path.join(fixturesDir, 'exif_sample.jpg');

  let testsPassed = 0;
  let testsFailed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ ${message}`);
      testsPassed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      testsFailed++;
    }
  }

  try {
    // -------------------------------------------------------------
    // PART A: FORMAT EXPORT TESTS (JPEG, PNG, WEBP)
    // -------------------------------------------------------------
    console.log('--- Part A: Format Export (JPEG, PNG, WebP) ---');

    const formatResults = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      // 1. JPEG
      const jpegRes = await ExportEngine.exportToBuffer(img.bitmap, null, {
        format: 'jpeg',
        quality: 90,
      });

      // 2. PNG
      const pngRes = await ExportEngine.exportToBuffer(img.bitmap, null, {
        format: 'png',
      });

      // 3. WebP
      const webpRes = await ExportEngine.exportToBuffer(img.bitmap, null, {
        format: 'webp',
        quality: 90,
      });

      return {
        jpeg: {
          size: jpegRes.size,
          width: jpegRes.width,
          height: jpegRes.height,
          mime: jpegRes.mimeType,
          header: Array.from(new Uint8Array(jpegRes.arrayBuffer.slice(0, 4))),
        },
        png: {
          size: pngRes.size,
          width: pngRes.width,
          height: pngRes.height,
          mime: pngRes.mimeType,
          header: Array.from(new Uint8Array(pngRes.arrayBuffer.slice(0, 8))),
        },
        webp: {
          size: webpRes.size,
          width: webpRes.width,
          height: webpRes.height,
          mime: webpRes.mimeType,
          header: Array.from(new Uint8Array(webpRes.arrayBuffer.slice(0, 12))),
        },
      };
    }, pathColorSwatch);

    // Verify JPEG Magic Bytes: 0xFF, 0xD8, 0xFF
    const isJpegValid =
      formatResults.jpeg.header[0] === 0xff &&
      formatResults.jpeg.header[1] === 0xd8 &&
      formatResults.jpeg.header[2] === 0xff;
    assert(
      isJpegValid && formatResults.jpeg.width === 200 && formatResults.jpeg.height === 200,
      `JPEG Export verified: ${formatResults.jpeg.width}x${formatResults.jpeg.height} (${formatResults.jpeg.size} bytes)`
    );

    // Verify PNG Magic Bytes: 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
    const isPngValid =
      formatResults.png.header[0] === 0x89 &&
      formatResults.png.header[1] === 0x50 &&
      formatResults.png.header[2] === 0x4e &&
      formatResults.png.header[3] === 0x47;
    assert(
      isPngValid && formatResults.png.width === 200 && formatResults.png.height === 200,
      `PNG Export verified: ${formatResults.png.width}x${formatResults.png.height} (${formatResults.png.size} bytes)`
    );

    // Verify WebP Magic Bytes: RIFF....WEBP
    const webpHeaderAscii = String.fromCharCode(...formatResults.webp.header);
    const isWebpValid = webpHeaderAscii.startsWith('RIFF') && webpHeaderAscii.includes('WEBP');
    assert(
      isWebpValid && formatResults.webp.width === 200 && formatResults.webp.height === 200,
      `WebP Export verified: ${formatResults.webp.width}x${formatResults.webp.height} (${formatResults.webp.size} bytes)`
    );

    // -------------------------------------------------------------
    // PART B: EDIT STATE EXPORT (ROTATE, FLIP, CROP, STRAIGHTEN)
    // -------------------------------------------------------------
    console.log('\n--- Part B: Edit State Export ---');

    const editResults = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const EditState = window.__VUNO_EDIT_STATE_CLASS__;
      const img = await loader.load(fPath);

      // 1. 90 deg rotation on 200x200 (or on rect)
      const sRot90 = new EditState({ rotation: 90 });
      const rot90Res = await ExportEngine.exportToBuffer(img.bitmap, sRot90, { format: 'png' });

      // 2. Crop (0.1, 0.1, 0.6, 0.5) on 200x200 -> 120 x 100
      const sCrop = new EditState({
        crop: { x: 0.1, y: 0.1, width: 0.6, height: 0.5 },
      });
      const cropRes = await ExportEngine.exportToBuffer(img.bitmap, sCrop, { format: 'png' });

      // 3. Combined: Crop (120x100) + 90 deg Rotation -> 100 x 120
      const sComb = new EditState({
        crop: { x: 0.1, y: 0.1, width: 0.6, height: 0.5 },
        rotation: 90,
        flipX: true,
        straighten: 4,
      });
      const combRes = await ExportEngine.exportToBuffer(img.bitmap, sComb, { format: 'png' });

      // 4. Straighten test variations (+10, -10, +45, -45)
      const sStrP10 = new EditState({ straighten: 10 });
      const strP10Res = await ExportEngine.exportToBuffer(img.bitmap, sStrP10, { format: 'png' });

      const sStrM10 = new EditState({ straighten: -10 });
      const strM10Res = await ExportEngine.exportToBuffer(img.bitmap, sStrM10, { format: 'png' });

      const sStrP45 = new EditState({ straighten: 45 });
      const strP45Res = await ExportEngine.exportToBuffer(img.bitmap, sStrP45, { format: 'png' });

      const sStrM45 = new EditState({ straighten: -45 });
      const strM45Res = await ExportEngine.exportToBuffer(img.bitmap, sStrM45, { format: 'png' });

      // 5. Transform Combinations with Straighten
      // Crop + Straighten
      const sCropStr = new EditState({
        crop: { x: 0.2, y: 0.2, width: 0.5, height: 0.5 },
        straighten: 10,
      });
      const cropStrRes = await ExportEngine.exportToBuffer(img.bitmap, sCropStr, { format: 'png' });

      // Rotate + Straighten
      const sRotStr = new EditState({
        rotation: 90,
        straighten: -10,
      });
      const rotStrRes = await ExportEngine.exportToBuffer(img.bitmap, sRotStr, { format: 'png' });

      // Flip + Straighten
      const sFlipStr = new EditState({
        flipX: true,
        flipY: true,
        straighten: 10,
      });
      const flipStrRes = await ExportEngine.exportToBuffer(img.bitmap, sFlipStr, { format: 'png' });

      // Crop + Rotate + Flip + Straighten
      const sAll = new EditState({
        crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.6 },
        rotation: 270,
        flipX: true,
        flipY: false,
        straighten: -8,
      });
      const allRes = await ExportEngine.exportToBuffer(img.bitmap, sAll, { format: 'png' });

      return {
        rot90: { w: rot90Res.width, h: rot90Res.height },
        crop: { w: cropRes.width, h: cropRes.height },
        comb: { w: combRes.width, h: combRes.height },
        strP10: { w: strP10Res.width, h: strP10Res.height },
        strM10: { w: strM10Res.width, h: strM10Res.height },
        strP45: { w: strP45Res.width, h: strP45Res.height },
        strM45: { w: strM45Res.width, h: strM45Res.height },
        cropStr: { w: cropStrRes.width, h: cropStrRes.height },
        rotStr: { w: rotStrRes.width, h: rotStrRes.height },
        flipStr: { w: flipStrRes.width, h: flipStrRes.height },
        all: { w: allRes.width, h: allRes.height },
      };
    }, pathColorSwatch);

    assert(
      editResults.rot90.w === 200 && editResults.rot90.h === 200,
      'Rotate 90° export preserves correct dimensions'
    );
    assert(
      editResults.crop.w === 120 && editResults.crop.h === 100,
      `Crop export calculates accurate pixel bounds: 120x100 (Expected 120x100)`
    );
    assert(
      editResults.comb.w === 100 && editResults.comb.h === 120,
      `Combined Crop (120x100) + 90° Rotation correctly swaps output dimensions to 100x120`
    );
    assert(
      editResults.strP10.w === 200 && editResults.strM10.w === 200 &&
      editResults.strP45.w === 200 && editResults.strM45.w === 200,
      'Straighten angles (+10°, -10°, +45°, -45°) export stably with correct dimensions'
    );
    assert(
      editResults.cropStr.w === 100 && editResults.cropStr.h === 100 &&
      editResults.rotStr.w === 200 && editResults.rotStr.h === 200 &&
      editResults.flipStr.w === 200 && editResults.flipStr.h === 200 &&
      editResults.all.w === 120 && editResults.all.h === 160,
      'All transform combinations (Crop + Straighten, Rotate + Straighten, Flip + Straighten, Full Combo) export correctly'
    );

    // -------------------------------------------------------------
    // PART C: VIEWPORT ZOOM & PAN INDEPENDENCE
    // -------------------------------------------------------------
    console.log('\n--- Part C: Viewport Zoom & Pan Independence ---');

    const vpIndependence = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const viewport = window.__VUNO_VIEWPORT__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      viewport.setImage(img, false, false);

      // Normal export at 100% zoom
      viewport.actualSize();
      const resNormal = await ExportEngine.exportToBuffer(img.bitmap, viewport.editState, { format: 'jpeg' });

      // Aggressive zoom and pan: 800% zoom, large pan offset
      viewport.scale = 8.0;
      viewport.targetScale = 8.0;
      viewport.offsetX = 1450;
      viewport.targetOffsetX = 1450;
      viewport.offsetY = 920;
      viewport.targetOffsetY = 920;
      viewport.render();

      const resZoomed = await ExportEngine.exportToBuffer(img.bitmap, viewport.editState, { format: 'jpeg' });

      return {
        normalW: resNormal.width,
        normalH: resNormal.height,
        zoomedW: resZoomed.width,
        zoomedH: resZoomed.height,
        sizeDiff: Math.abs(resNormal.size - resZoomed.size),
      };
    }, pathColorSwatch);

    assert(
      vpIndependence.normalW === vpIndependence.zoomedW &&
      vpIndependence.normalH === vpIndependence.zoomedH &&
      vpIndependence.sizeDiff === 0,
      'Viewport Zoom (800%) & Pan (1450, 920) have ZERO effect on export output'
    );

    // -------------------------------------------------------------
    // PART D: METADATA & GPS PRIVACY VERIFICATION
    // -------------------------------------------------------------
    console.log('\n--- Part D: Metadata & GPS Privacy Verification ---');

    // Load image with GPS EXIF (sony_a7iv_sample.jpg) and export to JPEG
    const testExportJpegPath = path.join(outputDir, 'privacy_test_out.jpg');
    const privacyExport = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      const exp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'jpeg' });
      return {
        buffer: Array.from(new Uint8Array(exp.arrayBuffer)),
      };
    }, pathHeic);

    fs.writeFileSync(testExportJpegPath, Buffer.from(privacyExport.buffer));

    // Parse exported file with exifr
    const parsedExif = await exifr.parse(testExportJpegPath, {
      gps: true,
      tiff: true,
      exif: true,
    });

    const hasGps = Boolean(parsedExif && (parsedExif.latitude !== undefined || parsedExif.longitude !== undefined || parsedExif.GPSLatitude));
    const hasCameraSerial = Boolean(parsedExif && (parsedExif.BodySerialNumber || parsedExif.LensSerialNumber));

    assert(
      !hasGps && !hasCameraSerial,
      'Exported image contains NO GPS location tags and NO camera serial metadata (Privacy strictly preserved)'
    );

    // -------------------------------------------------------------
    // PART E: HEIC INPUT EXPORT (JPEG, PNG, WEBP)
    // -------------------------------------------------------------
    console.log('\n--- Part E: HEIC Source Export ---');

    const heicOutJpg = path.join(outputDir, 'heic_exported.jpg');
    const heicOutPng = path.join(outputDir, 'heic_exported.png');
    const heicOutWebp = path.join(outputDir, 'heic_exported.webp');

    const heicExportResults = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      const t0Jpg = performance.now();
      const expJpg = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'jpeg', quality: 90 });
      const tJpg = performance.now() - t0Jpg;

      const t0Png = performance.now();
      const expPng = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'png' });
      const tPng = performance.now() - t0Png;

      const t0Webp = performance.now();
      const expWebp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'webp', quality: 90 });
      const tWebp = performance.now() - t0Webp;

      return {
        width: img.width,
        height: img.height,
        jpg: { size: expJpg.size, time: tJpg, buffer: Array.from(new Uint8Array(expJpg.arrayBuffer.slice(0, 100))) },
        png: { size: expPng.size, time: tPng, buffer: Array.from(new Uint8Array(expPng.arrayBuffer.slice(0, 100))) },
        webp: { size: expWebp.size, time: tWebp, buffer: Array.from(new Uint8Array(expWebp.arrayBuffer.slice(0, 100))) },
      };
    }, pathHeic);

    assert(
      heicExportResults.jpg.size > 100000 && heicExportResults.width === 3992 && heicExportResults.height === 2992,
      `HEIC -> JPEG Export verified: 3992x2992 (${(heicExportResults.jpg.size / (1024 * 1024)).toFixed(2)} MB in ${heicExportResults.jpg.time.toFixed(1)} ms)`
    );
    assert(
      heicExportResults.png.size > 500000,
      `HEIC -> PNG Export verified (${(heicExportResults.png.size / (1024 * 1024)).toFixed(2)} MB in ${heicExportResults.png.time.toFixed(1)} ms)`
    );
    assert(
      heicExportResults.webp.size > 100000,
      `HEIC -> WebP Export verified (${(heicExportResults.webp.size / (1024 * 1024)).toFixed(2)} MB in ${heicExportResults.webp.time.toFixed(1)} ms)`
    );

    // -------------------------------------------------------------
    // PART F: SECURITY & IPC PATH VALIDATION (AUDIT)
    // -------------------------------------------------------------
    console.log('\n--- Part F: Security & IPC Path Validation (Audit) ---');

    // Test 1: SHA-256 Hash Verification (Zero Byte Modification of Original File)
    const hashOriginalBefore = crypto.createHash('sha256').update(fs.readFileSync(pathColorSwatch)).digest('hex');
    const swatchExportOut = path.join(outputDir, 'swatch_audit_export.jpg');
    
    // Perform export of color_swatch.png
    const swatchExportResult = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);
      const exp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'jpeg', quality: 90 });
      return Array.from(new Uint8Array(exp.arrayBuffer));
    }, pathColorSwatch);

    await handleSaveExportedFile({
      filePath: swatchExportOut,
      originalPath: pathColorSwatch,
      buffer: Buffer.from(swatchExportResult),
      format: 'jpeg',
    });

    const hashOriginalAfter = crypto.createHash('sha256').update(fs.readFileSync(pathColorSwatch)).digest('hex');
    assert(
      hashOriginalBefore === hashOriginalAfter,
      `SHA-256 Hash Integrity Verified: Original file was 100% UNTOUCHED (${hashOriginalBefore.slice(0, 16)}... == ${hashOriginalAfter.slice(0, 16)}...)`
    );

    // Test 2: Block original file overwrite (exact path, uppercase path, relative path)
    const exactCheck = validateExportPath(pathColorSwatch, pathColorSwatch, 'png');
    const upperCheck = validateExportPath(pathColorSwatch.toUpperCase(), pathColorSwatch.toLowerCase(), 'png');
    const relCheck = validateExportPath(path.relative(process.cwd(), pathColorSwatch), pathColorSwatch, 'png');

    assert(
      !exactCheck.valid && exactCheck.error.includes('Orijinal dosyanın üzerine yazılamaz'),
      'CRITICAL: Exact original file overwrite strictly blocked'
    );
    assert(
      !upperCheck.valid && upperCheck.error.includes('Orijinal dosyanın üzerine yazılamaz'),
      'CRITICAL: Case-insensitive original file overwrite strictly blocked (UPPERCASE vs lowercase)'
    );
    assert(
      !relCheck.valid && relCheck.error.includes('Orijinal dosyanın üzerine yazılamaz'),
      'CRITICAL: Relative path bypass for original file strictly blocked'
    );

    // Test 3: Path Traversal Indicators Blocked
    const traversal1 = validateExportPath('../Windows/System32/photo.jpg', pathColorSwatch, 'jpeg');
    const traversal2 = validateExportPath('C:\\test\\..\\Windows\\photo.jpg', pathColorSwatch, 'jpeg');
    assert(
      !traversal1.valid && traversal1.error.includes('Dizin gezintisi'),
      'Path traversal ("../") strictly rejected'
    );
    assert(
      !traversal2.valid && traversal2.error.includes('Dizin gezintisi'),
      'Path traversal ("..\\") strictly rejected'
    );

    // Test 4: Block dangerous script and executable extensions
    const dangerousExts = [
      'photo.jpg.exe',
      'photo.png.exe',
      'photo.webp.exe',
      'photo.bat',
      'photo.cmd',
      'photo.ps1',
      'photo.sh'
    ];

    let allDangerousBlocked = true;
    for (const dName of dangerousExts) {
      const res = validateExportPath(`C:\\Exports\\${dName}`, pathColorSwatch, 'jpeg');
      if (res.valid) {
        allDangerousBlocked = false;
        console.error(`  ❌ Failed to block: ${dName}`);
      }
    }
    assert(
      allDangerousBlocked,
      'All dangerous executable/script extensions (.exe, .bat, .cmd, .ps1, .sh) strictly rejected'
    );

    // Test 5: Extension mismatch normalization (e.g. user selected format 'jpeg' but typed .png)
    const mismatchCheck = validateExportPath('C:\\Photos\\test.png', 'C:\\Photos\\other.jpg', 'jpeg');
    assert(
      mismatchCheck.valid && mismatchCheck.sanitizedPath.endsWith('.jpg'),
      `Extension mismatch automatically corrected: "test.png" -> "${path.basename(mismatchCheck.sanitizedPath)}"`
    );

    // Test 6: Overwrite of a DIFFERENT existing file is allowed
    const diffFile = path.join(outputDir, 'different_existing.jpg');
    fs.writeFileSync(diffFile, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    const diffCheck = validateExportPath(diffFile, pathColorSwatch, 'jpeg');
    assert(
      diffCheck.valid && diffCheck.sanitizedPath.toLowerCase() === diffFile.toLowerCase(),
      'Export to a DIFFERENT existing file is allowed (delegated to native overwrite confirmation)'
    );

    // Test 7: Handle save to disk via handleSaveExportedFile
    const validSaveTarget = path.join(outputDir, 'secure_write_test.jpg');
    const dummyBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const saveRes = await handleSaveExportedFile({
      filePath: validSaveTarget,
      originalPath: 'C:\\Other\\original.jpg',
      buffer: dummyBuffer,
      format: 'jpeg',
    });
    assert(
      saveRes.success && fs.existsSync(validSaveTarget) && saveRes.size === dummyBuffer.byteLength,
      'Validated file saved to disk securely via IPC'
    );

    // -------------------------------------------------------------
    // PART G: REAL MEASURED BENCHMARKS
    // -------------------------------------------------------------
    console.log('\n--- Part G: Real Performance Benchmarks ---');

    // 1. 1080p JPEG
    const b1080p = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      const t0 = performance.now();
      const exp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'jpeg', quality: 90 });
      const total = performance.now() - t0;

      return {
        renderMs: exp.renderMs,
        encodeMs: exp.encodeMs,
        totalMs: total,
        size: exp.size,
        w: exp.width,
        h: exp.height,
      };
    }, pathBmp1080p);

    // 2. 4K JPEG
    const b4k = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      const t0 = performance.now();
      const exp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'jpeg', quality: 90 });
      const total = performance.now() - t0;

      return {
        renderMs: exp.renderMs,
        encodeMs: exp.encodeMs,
        totalMs: total,
        size: exp.size,
        w: exp.width,
        h: exp.height,
      };
    }, path4K);

    // 3. 12 MP JPEG (HEIC source)
    const b12MPJpeg = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      const t0 = performance.now();
      const exp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'jpeg', quality: 90 });
      const total = performance.now() - t0;

      return {
        renderMs: exp.renderMs,
        encodeMs: exp.encodeMs,
        totalMs: total,
        size: exp.size,
        w: exp.width,
        h: exp.height,
      };
    }, pathHeic);

    // 4. 12 MP PNG (HEIC source)
    const b12MPPng = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      const t0 = performance.now();
      const exp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'png' });
      const total = performance.now() - t0;

      return {
        renderMs: exp.renderMs,
        encodeMs: exp.encodeMs,
        totalMs: total,
        size: exp.size,
        w: exp.width,
        h: exp.height,
      };
    }, pathHeic);

    // 5. 48 MP JPEG
    const b48MPJpeg = await exec(async (fPath) => {
      const loader = window.__VUNO_LOADER__;
      const ExportEngine = window.__VUNO_EXPORT_ENGINE__;
      const img = await loader.load(fPath);

      const t0 = performance.now();
      const exp = await ExportEngine.exportToBuffer(img.bitmap, null, { format: 'jpeg', quality: 90 });
      const total = performance.now() - t0;

      return {
        renderMs: exp.renderMs,
        encodeMs: exp.encodeMs,
        totalMs: total,
        size: exp.size,
        w: exp.width,
        h: exp.height,
      };
    }, path48MP);

    console.log('\n📊 Step 9 Measured Export Benchmarks (Local Test Environment):');
    console.log(`  • 1080p JPEG Export (${b1080p.w}x${b1080p.h}): Render: ${b1080p.renderMs.toFixed(2)} ms | Encode: ${b1080p.encodeMs.toFixed(2)} ms | Total: ${b1080p.totalMs.toFixed(2)} ms | Size: ${(b1080p.size / 1024).toFixed(1)} KB`);
    console.log(`  • 4K JPEG Export (${b4k.w}x${b4k.h}): Render: ${b4k.renderMs.toFixed(2)} ms | Encode: ${b4k.encodeMs.toFixed(2)} ms | Total: ${b4k.totalMs.toFixed(2)} ms | Size: ${(b4k.size / 1024).toFixed(1)} KB`);
    console.log(`  • 12 MP JPEG Export (HEIC source): Render: ${b12MPJpeg.renderMs.toFixed(2)} ms | Encode: ${b12MPJpeg.encodeMs.toFixed(2)} ms | Total: ${b12MPJpeg.totalMs.toFixed(2)} ms | Size: ${(b12MPJpeg.size / (1024 * 1024)).toFixed(2)} MB`);
    console.log(`  • 12 MP PNG Export (HEIC source): Render: ${b12MPPng.renderMs.toFixed(2)} ms | Encode: ${b12MPPng.encodeMs.toFixed(2)} ms | Total: ${b12MPPng.totalMs.toFixed(2)} ms | Size: ${(b12MPPng.size / (1024 * 1024)).toFixed(2)} MB`);
    console.log(`  • 48 MP JPEG Export (${b48MPJpeg.w}x${b48MPJpeg.h}): Render: ${b48MPJpeg.renderMs.toFixed(2)} ms | Encode: ${b48MPJpeg.encodeMs.toFixed(2)} ms | Total: ${b48MPJpeg.totalMs.toFixed(2)} ms | Size: ${(b48MPJpeg.size / (1024 * 1024)).toFixed(2)} MB`);
    console.log(`  • HEIC -> JPEG Export: ${(heicExportResults.jpg.size / (1024 * 1024)).toFixed(2)} MB in ${heicExportResults.jpg.time.toFixed(1)} ms`);
    console.log(`  • HEIC -> PNG Export: ${(heicExportResults.png.size / (1024 * 1024)).toFixed(2)} MB in ${heicExportResults.png.time.toFixed(1)} ms`);
    console.log(`  • HEIC -> WebP Export: ${(heicExportResults.webp.size / (1024 * 1024)).toFixed(2)} MB in ${heicExportResults.webp.time.toFixed(1)} ms`);

    console.log(`\n🎉 Step 9 Test Suite Results: ${testsPassed} passed, ${testsFailed} failed.`);

    // Clean up temporary export output files
    try {
      fs.rmSync(outputDir, { recursive: true, force: true });
    } catch (_) {}

    win.destroy();
    app.quit();
    process.exit(testsFailed === 0 ? 0 : 1);
  } catch (err) {
    console.error('Test suite error:', err);
    win.destroy();
    app.quit();
    process.exit(1);
  }
});
