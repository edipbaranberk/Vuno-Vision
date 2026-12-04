/**
 * Vuno Vision — Local AI Inference Runtime (ONNX Runtime Web: WebGPU + WASM)
 * Runs entirely offline using models downloaded into userData/ai-pack.
 */

let ort = null;
const sessionCache = new Map();
let runtimeInitialized = false;
let initPromise = null;

export async function isAiPackReady() {
  const api = window.vunoAPI;
  if (!api || typeof api.getAiPackStatus !== 'function') return false;
  try {
    const status = await api.getAiPackStatus();
    return Boolean(status?.installed);
  } catch {
    return false;
  }
}

async function ensureRuntimeInitialized() {
  if (runtimeInitialized) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const api = window.vunoAPI;
    if (!api || typeof api.readAiPackFile !== 'function') return false;
    const ready = await isAiPackReady();
    if (!ready) return false;

    const [ortJsBytes, wasmBytes, mjsBytes] = await Promise.all([
      api.readAiPackFile('ort.all.min.mjs'),
      api.readAiPackFile('ort-wasm-simd-threaded.jsep.wasm'),
      api.readAiPackFile('ort-wasm-simd-threaded.jsep.mjs'),
    ]);

    if (!ortJsBytes) return false;
    const ortJsUrl = URL.createObjectURL(new Blob([ortJsBytes], { type: 'text/javascript' }));
    ort = await import(/* @vite-ignore */ ortJsUrl);

    if (wasmBytes && mjsBytes) {
      const wasmUrl = URL.createObjectURL(new Blob([wasmBytes], { type: 'application/wasm' }));
      const mjsUrl = URL.createObjectURL(new Blob([mjsBytes], { type: 'text/javascript' }));
      ort.env.wasm.wasmPaths = {
        'ort-wasm-simd-threaded.jsep.wasm': wasmUrl,
        'ort-wasm-simd-threaded.jsep.mjs': mjsUrl,
        wasm: wasmUrl,
        mjs: mjsUrl,
      };
    }

    ort.env.wasm.numThreads = window.crossOriginIsolated
      ? Math.min(4, navigator.hardwareConcurrency || 4)
      : 1;

    runtimeInitialized = true;
    return true;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

async function getSession(modelFileName, forceWasm = false) {
  const cacheKey = forceWasm ? `${modelFileName}:wasm` : modelFileName;
  if (sessionCache.has(cacheKey)) {
    return sessionCache.get(cacheKey);
  }
  const ok = await ensureRuntimeInitialized();
  if (!ok) throw new Error('AI Pack not installed');

  const bytes = await window.vunoAPI.readAiPackFile(modelFileName);
  if (!bytes) throw new Error(`Missing AI model: ${modelFileName}`);

  const modelData = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // GFPGAN FP16 StyleGAN2 ops return zeros on some WebGPU drivers; run it on WASM reliably.
  const useWasmOnly = forceWasm || modelFileName === 'gfpgan-1.4.onnx';
  let session;
  if (useWasmOnly) {
    session = await ort.InferenceSession.create(modelData, {
      executionProviders: ['wasm'],
    });
  } else {
    try {
      session = await ort.InferenceSession.create(modelData, {
        executionProviders: ['webgpu', 'wasm'],
      });
    } catch {
      session = await ort.InferenceSession.create(modelData, {
        executionProviders: ['wasm'],
      });
    }
  }
  sessionCache.set(cacheKey, session);
  return session;
}

function sourceToCanvas(source) {
  if (source instanceof HTMLCanvasElement) return source;
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(source, 0, 0, w, h);
  return c;
}

/**
 * 1. AI Background Removal (RMBG-1.4 Quantized)
 * @param {HTMLImageElement|ImageBitmap|HTMLCanvasElement} source
 * @returns {Promise<HTMLCanvasElement>} Transparent PNG-ready canvas
 */
export async function runAiCutout(source) {
  const session = await getSession('rmbg-1.4-q8.onnx');
  const srcCanvas = sourceToCanvas(source);
  const origW = srcCanvas.width;
  const origH = srcCanvas.height;

  const size = 1024;
  const prep = document.createElement('canvas');
  prep.width = size;
  prep.height = size;
  const prepCtx = prep.getContext('2d');
  prepCtx.drawImage(srcCanvas, 0, 0, size, size);
  const { data } = prepCtx.getImageData(0, 0, size, size);

  const area = size * size;
  const input = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) {
    const idx = i * 4;
    input[i] = data[idx] / 255.0 - 0.5;
    input[area + i] = data[idx + 1] / 255.0 - 0.5;
    input[2 * area + i] = data[idx + 2] / 255.0 - 0.5;
  }

  const inputName = session.inputNames[0];
  const tensor = new ort.Tensor('float32', input, [1, 3, size, size]);
  const results = await session.run({ [inputName]: tensor });
  const outTensor = results[session.outputNames[0]];
  const out = outTensor.data;

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < area; i++) {
    if (out[i] < min) min = out[i];
    if (out[i] > max) max = out[i];
  }
  const range = max - min || 1;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = size;
  maskCanvas.height = size;
  const maskCtx = maskCanvas.getContext('2d');
  const maskImg = maskCtx.createImageData(size, size);
  for (let i = 0; i < area; i++) {
    const alpha = Math.max(0, Math.min(255, Math.round(((out[i] - min) / range) * 255)));
    const p = i * 4;
    maskImg.data[p] = 255;
    maskImg.data[p + 1] = 255;
    maskImg.data[p + 2] = 255;
    maskImg.data[p + 3] = alpha;
  }
  maskCtx.putImageData(maskImg, 0, 0);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = origW;
  outCanvas.height = origH;
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(srcCanvas, 0, 0);
  outCtx.globalCompositeOperation = 'destination-in';
  outCtx.drawImage(maskCanvas, 0, 0, origW, origH);
  outCtx.globalCompositeOperation = 'source-over';
  return outCanvas;
}

/**
 * 2. AI 2x Super Resolution (Swin2SR Lightweight x2)
 * Uses overlapping 64x64 tiles to handle arbitrary resolutions cleanly.
 * @param {ImageData} imageData
 * @param {(percent: number) => void} [onProgress]
 * @returns {Promise<ImageData>}
 */
export async function runAiUpscale2x(imageData, onProgress) {
  const session = await getSession('swin2sr-x2.onnx');
  const { width: W, height: H, data: src } = imageData;
  const dstW = W * 2;
  const dstH = H * 2;
  const dst = new Uint8ClampedArray(dstW * dstH * 4);

  const tileCore = 64;
  const pad = 8;
  const tileSize = tileCore + pad * 2; // 80 (multiple of 8)
  const inputName = session.inputNames[0];

  const cols = Math.ceil(W / tileCore);
  const rows = Math.ceil(H / tileCore);
  const totalTiles = cols * rows;
  let doneTiles = 0;

  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const coreX = rx * tileCore;
      const coreY = ry * tileCore;
      const coreW = Math.min(tileCore, W - coreX);
      const coreH = Math.min(tileCore, H - coreY);

      const area = tileSize * tileSize;
      const input = new Float32Array(3 * area);

      for (let ty = 0; ty < tileSize; ty++) {
        const sy = Math.max(0, Math.min(H - 1, coreY - pad + ty));
        for (let tx = 0; tx < tileSize; tx++) {
          const sx = Math.max(0, Math.min(W - 1, coreX - pad + tx));
          const sIdx = (sy * W + sx) * 4;
          const tIdx = ty * tileSize + tx;
          input[tIdx] = src[sIdx] / 255.0;
          input[area + tIdx] = src[sIdx + 1] / 255.0;
          input[2 * area + tIdx] = src[sIdx + 2] / 255.0;
        }
      }

      const tensor = new ort.Tensor('float32', input, [1, 3, tileSize, tileSize]);
      const results = await session.run({ [inputName]: tensor });
      const outTensor = results[session.outputNames[0]];
      const out = outTensor.data;
      const outTileW = tileSize * 2;
      const outArea = outTileW * outTileW;

      for (let dy = 0; dy < coreH * 2; dy++) {
        const oy = pad * 2 + dy;
        const dstY = coreY * 2 + dy;
        for (let dx = 0; dx < coreW * 2; dx++) {
          const ox = pad * 2 + dx;
          const dstX = coreX * 2 + dx;
          const oIdx = oy * outTileW + ox;
          const dIdx = (dstY * dstW + dstX) * 4;
          const r = out[oIdx];
          const g = out[outArea + oIdx];
          const b = out[2 * outArea + oIdx];
          dst[dIdx] = Math.max(0, Math.min(255, Math.round(r * 255)));
          dst[dIdx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
          dst[dIdx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
          const sAlphaIdx = (Math.min(H - 1, coreY + (dy >> 1)) * W + Math.min(W - 1, coreX + (dx >> 1))) * 4 + 3;
          dst[dIdx + 3] = src[sAlphaIdx];
        }
      }

      doneTiles++;
      if (onProgress) onProgress(Math.round((doneTiles / totalTiles) * 100));
    }
  }

  return new ImageData(dst, dstW, dstH);
}

/**
 * 3. AI Object Removal / Inpainting (LaMa FP32)
 * Crops a generous context region around the mask, runs LaMa, and composites back.
 * @param {ImageBitmap|HTMLCanvasElement} sourceBitmap
 * @param {HTMLCanvasElement} maskCanvas
 * @returns {Promise<ImageBitmap>}
 */
export async function runAiInpaint(sourceBitmap, maskCanvas) {
  const session = await getSession('lama-fp32.onnx');
  const srcCanvas = sourceToCanvas(sourceBitmap);
  const W = srcCanvas.width;
  const H = srcCanvas.height;

  // Detect model's expected spatial dimension if fixed (Carve/LaMa-ONNX uses 800x800 or 512x512)
  let modelSize = 800;
  try {
    const firstInput = session.inputNames[0];
    const meta = session.inputMetadata?.[firstInput];
    const dims = meta?.dimensions;
    if (Array.isArray(dims) && typeof dims[2] === 'number' && dims[2] > 0) {
      modelSize = dims[2];
    }
  } catch {}

  const mCtx = maskCanvas.getContext('2d');
  const mData = mCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data;
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = 0; y < maskCanvas.height; y++) {
    for (let x = 0; x < maskCanvas.width; x++) {
      if (mData[(y * maskCanvas.width + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return await createImageBitmap(srcCanvas);
  }

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const pad = Math.max(96, Math.round(Math.max(boxW, boxH) * 0.6));
  const rx = Math.max(0, minX - pad);
  const ry = Math.max(0, minY - pad);
  const rw = Math.min(W - rx, boxW + pad * 2);
  const rh = Math.min(H - ry, boxH + pad * 2);

  const imgPrep = document.createElement('canvas');
  imgPrep.width = modelSize;
  imgPrep.height = modelSize;
  imgPrep.getContext('2d').drawImage(srcCanvas, rx, ry, rw, rh, 0, 0, modelSize, modelSize);
  const imgPx = imgPrep.getContext('2d').getImageData(0, 0, modelSize, modelSize).data;

  const maskPrep = document.createElement('canvas');
  maskPrep.width = modelSize;
  maskPrep.height = modelSize;
  maskPrep.getContext('2d').drawImage(maskCanvas, rx, ry, rw, rh, 0, 0, modelSize, modelSize);
  const maskPx = maskPrep.getContext('2d').getImageData(0, 0, modelSize, modelSize).data;

  const area = modelSize * modelSize;
  const imageInput = new Float32Array(3 * area);
  const maskInput = new Float32Array(area);
  for (let i = 0; i < area; i++) {
    const p = i * 4;
    imageInput[i] = imgPx[p] / 255.0;
    imageInput[area + i] = imgPx[p + 1] / 255.0;
    imageInput[2 * area + i] = imgPx[p + 2] / 255.0;
    maskInput[i] = maskPx[p + 3] > 20 ? 1.0 : 0.0;
  }

  const imgName = session.inputNames.find((n) => n.toLowerCase().includes('image')) || session.inputNames[0];
  const mskName = session.inputNames.find((n) => n.toLowerCase().includes('mask')) || session.inputNames[1];

  const results = await session.run({
    [imgName]: new ort.Tensor('float32', imageInput, [1, 3, modelSize, modelSize]),
    [mskName]: new ort.Tensor('float32', maskInput, [1, 1, modelSize, modelSize]),
  });

  const out = results[session.outputNames[0]].data;
  // Some LaMa ONNX exports output 0..255, others 0..1
  let peak = 0;
  for (let i = 0; i < Math.min(out.length, 4096); i++) {
    if (out[i] > peak) peak = out[i];
  }
  const scale = peak > 2.0 ? 1.0 : 255.0;

  const outPatch = document.createElement('canvas');
  outPatch.width = modelSize;
  outPatch.height = modelSize;
  const outCtx = outPatch.getContext('2d');
  const outImg = outCtx.createImageData(modelSize, modelSize);
  for (let i = 0; i < area; i++) {
    const p = i * 4;
    outImg.data[p] = Math.max(0, Math.min(255, Math.round(out[i] * scale)));
    outImg.data[p + 1] = Math.max(0, Math.min(255, Math.round(out[area + i] * scale)));
    outImg.data[p + 2] = Math.max(0, Math.min(255, Math.round(out[2 * area + i] * scale)));
    outImg.data[p + 3] = maskPx[p + 3] > 20 ? 255 : 0;
  }
  outCtx.putImageData(outImg, 0, 0);

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = W;
  finalCanvas.height = H;
  const fCtx = finalCanvas.getContext('2d');
  fCtx.drawImage(srcCanvas, 0, 0);
  fCtx.drawImage(outPatch, 0, 0, modelSize, modelSize, rx, ry, rw, rh);

  return await createImageBitmap(finalCanvas);
}

/**
 * 4. AI Face & Old Photo Restoration (GFPGAN v1.4)
 * Restores facial details inside `region` (or full image if omitted) and blends smoothly.
 * @param {HTMLImageElement|ImageBitmap|HTMLCanvasElement} source
 * @param {{ x: number, y: number, width: number, height: number } | null} [region]
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function runAiFaceRestore(source, region = null) {
  const session = await getSession('gfpgan-1.4.onnx');
  const srcCanvas = sourceToCanvas(source);
  const W = srcCanvas.width;
  const H = srcCanvas.height;

  const rx = region ? Math.max(0, Math.round(region.x)) : 0;
  const ry = region ? Math.max(0, Math.round(region.y)) : 0;
  const rw = region ? Math.min(W - rx, Math.max(16, Math.round(region.width))) : W;
  const rh = region ? Math.min(H - ry, Math.max(16, Math.round(region.height))) : H;

  const size = 512;
  const prep = document.createElement('canvas');
  prep.width = size;
  prep.height = size;
  prep.getContext('2d').drawImage(srcCanvas, rx, ry, rw, rh, 0, 0, size, size);
  const px = prep.getContext('2d').getImageData(0, 0, size, size).data;

  const area = size * size;
  const input = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) {
    const p = i * 4;
    input[i] = px[p] / 127.5 - 1.0;
    input[area + i] = px[p + 1] / 127.5 - 1.0;
    input[2 * area + i] = px[p + 2] / 127.5 - 1.0;
  }

  const inputName = session.inputNames[0];
  const results = await session.run({
    [inputName]: new ort.Tensor('float32', input, [1, 3, size, size]),
  });
  const out = results[session.outputNames[0]].data;

  // Guard against silent zero/NaN GPU output
  let hasSignal = false;
  for (let i = 0; i < Math.min(out.length, 4096); i += 17) {
    if (Number.isFinite(out[i]) && Math.abs(out[i]) > 1e-4) {
      hasSignal = true;
      break;
    }
  }
  if (!hasSignal) {
    throw new Error('Yüz onarım modeli geçersiz çıktı üretti.');
  }

  const patch = document.createElement('canvas');
  patch.width = size;
  patch.height = size;
  const pCtx = patch.getContext('2d');
  const outImg = pCtx.createImageData(size, size);
  for (let i = 0; i < area; i++) {
    const p = i * 4;
    const r = (out[i] * 0.5 + 0.5) * 255;
    const g = (out[area + i] * 0.5 + 0.5) * 255;
    const b = (out[2 * area + i] * 0.5 + 0.5) * 255;
    outImg.data[p] = Math.max(0, Math.min(255, Math.round(r)));
    outImg.data[p + 1] = Math.max(0, Math.min(255, Math.round(g)));
    outImg.data[p + 2] = Math.max(0, Math.min(255, Math.round(b)));
    // Soft feathered alpha near edges for seamless blending
    const x = i % size;
    const y = (i / size) | 0;
    const edgeX = Math.min(x, size - 1 - x) / 36;
    const edgeY = Math.min(y, size - 1 - y) / 36;
    const alpha = region ? Math.max(0, Math.min(1, Math.min(edgeX, edgeY))) : 1;
    outImg.data[p + 3] = Math.round(alpha * 255);
  }
  pCtx.putImageData(outImg, 0, 0);

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = W;
  finalCanvas.height = H;
  const fCtx = finalCanvas.getContext('2d');
  fCtx.drawImage(srcCanvas, 0, 0);
  fCtx.drawImage(patch, 0, 0, size, size, rx, ry, rw, rh);
  return finalCanvas;
}
