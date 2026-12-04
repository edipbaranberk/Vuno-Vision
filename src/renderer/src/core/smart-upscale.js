/**
 * Vuno Vision - Instant 2x Smart Upscale & Edge Enhance
 * Pure local multi-stage high-quality interpolation + adaptive unsharp mask
 * with zero external weights or cloud dependency.
 */

import { isAiPackReady, runAiUpscale2x } from './ai-runtime.js';

/**
 * Apply fast 3x3 sharpening convolution kernel on ImageData in-place.
 * @param {ImageData} imgData
 * @param {number} amount 0..1 strength
 */
function applyUnsharpMask(imgData, amount = 0.85) {
  const { width, height, data } = imgData;
  const copy = new Uint8ClampedArray(data);
  const w4 = width * 4;

  // 2-step radius (1px + 2px) clarity & edge sharpening so high-res photos visibly pop
  for (let y = 2; y < height - 2; y++) {
    const row = y * w4;
    for (let x = 2; x < width - 2; x++) {
      const idx = row + x * 4;
      for (let c = 0; c < 3; c++) {
        const i = idx + c;
        const center = copy[i];
        const near = (copy[i - 4] + copy[i + 4] + copy[i - w4] + copy[i + w4]) * 0.25;
        const wide = (copy[i - 8] + copy[i + 8] + copy[i - w4 * 2] + copy[i + w4 * 2]) * 0.25;
        const blur = near * 0.65 + wide * 0.35;
        const detail = center - blur;
        if (Math.abs(detail) > 1.8) {
          const val = center + detail * amount;
          data[i] = val < 0 ? 0 : val > 255 ? 255 : val;
        }
      }
    }
  }
}

/**
 * Upscale an image 2x cleanly and return PNG blob + dimensions.
 * Caps output at 8192px on longest side to stay memory-safe.
 * @param {{ bitmap: ImageBitmap|HTMLImageElement, width: number, height: number }} imageData
 */
export async function smartUpscale2x(imageData, onProgress) {
  if (!imageData?.bitmap || !imageData.width || !imageData.height) {
    throw new Error('Yükseltilecek görsel bulunamadı.');
  }

  const maxDim = 8192;
  const scale = Math.min(2, maxDim / Math.max(imageData.width, imageData.height));
  if (scale <= 1.05) {
    throw new Error('Görsel zaten maksimum işleme boyutunda (8K).');
  }

  // If Optional AI Pack is installed and scale is ~2x, use Swin2SR ONNX
  if (scale >= 1.95 && await isAiPackReady()) {
    try {
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = imageData.width;
      srcCanvas.height = imageData.height;
      srcCanvas.getContext('2d').drawImage(imageData.bitmap, 0, 0, imageData.width, imageData.height);
      const srcImgData = srcCanvas.getContext('2d').getImageData(0, 0, imageData.width, imageData.height);
      const aiResult = await runAiUpscale2x(srcImgData, onProgress);
      const aiCanvas = document.createElement('canvas');
      aiCanvas.width = aiResult.width;
      aiCanvas.height = aiResult.height;
      aiCanvas.getContext('2d').putImageData(aiResult, 0, 0);
      const blob = await new Promise((resolve) => aiCanvas.toBlob(resolve, 'image/png'));
      if (blob) {
        return { blob, width: aiResult.width, height: aiResult.height, scale: 2, aiPowered: true };
      }
    } catch (err) {
      console.warn('AI Upscale fallback to local sharpen:', err);
    }
  }

  // Step 1: Intermediate 1.4x pass for cleaner anti-aliased edge scaling
  const midW = Math.round(imageData.width * Math.sqrt(scale));
  const midH = Math.round(imageData.height * Math.sqrt(scale));
  const midCanvas = document.createElement('canvas');
  midCanvas.width = midW;
  midCanvas.height = midH;
  const midCtx = midCanvas.getContext('2d');
  midCtx.imageSmoothingEnabled = true;
  midCtx.imageSmoothingQuality = 'high';
  midCtx.drawImage(imageData.bitmap, 0, 0, midW, midH);

  // Step 2: Final 2x pass
  const outW = Math.round(imageData.width * scale);
  const outH = Math.round(imageData.height * scale);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(midCanvas, 0, 0, outW, outH);

  // Step 3: Adaptive edge sharpening
  const pixels = outCtx.getImageData(0, 0, outW, outH);
  applyUnsharpMask(pixels, 0.9);
  outCtx.putImageData(pixels, 0, 0);

  const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG çıktısı oluşturulamadı.');

  return {
    blob,
    width: outW,
    height: outH,
    scale: Number(scale.toFixed(2)),
  };
}
