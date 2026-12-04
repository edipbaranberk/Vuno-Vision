/**
 * Vuno Vision — 1-Click Auto-Enhance (Histogram Contrast, Exposure & Vibrance)
 * 100% local, zero external dependencies.
 */

export async function autoEnhanceImage(imageData) {
  if (!imageData?.bitmap || !imageData.width || !imageData.height) {
    throw new Error('İyileştirilecek görsel bulunamadı.');
  }

  const w = imageData.width;
  const h = imageData.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imageData.bitmap, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const totalPixels = w * h;

  // Build luminance & per-channel histograms (sampled for huge images)
  const step = totalPixels > 2000000 ? 4 : 1;
  const histR = new Uint32Array(256);
  const histG = new Uint32Array(256);
  const histB = new Uint32Array(256);
  let sampleCount = 0;

  for (let i = 0; i < data.length; i += 4 * step) {
    if (data[i + 3] < 16) continue;
    histR[data[i]]++;
    histG[data[i + 1]]++;
    histB[data[i + 2]]++;
    sampleCount++;
  }

  if (sampleCount === 0) {
    throw new Error('Görselde işlenecek piksel bulunamadı.');
  }

  const findPercentile = (hist, pct) => {
    const target = sampleCount * pct;
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= target) return v;
    }
    return 255;
  };

  // Gentle 1%..99% percentile stretch blended 65% with original to avoid clipping
  const lowR = findPercentile(histR, 0.01), highR = Math.max(lowR + 1, findPercentile(histR, 0.99));
  const lowG = findPercentile(histG, 0.01), highG = Math.max(lowG + 1, findPercentile(histG, 0.99));
  const lowB = findPercentile(histB, 0.01), highB = Math.max(lowB + 1, findPercentile(histB, 0.99));

  const lutR = new Uint8ClampedArray(256);
  const lutG = new Uint8ClampedArray(256);
  const lutB = new Uint8ClampedArray(256);
  const blend = 0.65;

  for (let v = 0; v < 256; v++) {
    const sr = Math.max(0, Math.min(255, ((v - lowR) * 255) / (highR - lowR)));
    const sg = Math.max(0, Math.min(255, ((v - lowG) * 255) / (highG - lowG)));
    const sb = Math.max(0, Math.min(255, ((v - lowB) * 255) / (highB - lowB)));
    lutR[v] = Math.round(v * (1 - blend) + sr * blend);
    lutG[v] = Math.round(v * (1 - blend) + sg * blend);
    lutB[v] = Math.round(v * (1 - blend) + sb * blend);
  }

  // Apply LUT + subtle +12% vibrance boost on desaturated tones
  for (let i = 0; i < data.length; i += 4) {
    let r = lutR[data[i]];
    let g = lutG[data[i + 1]];
    let b = lutB[data[i + 2]];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max > 0 ? (max - min) / max : 0;
    const avg = (r + g + b) / 3;
    const vib = 0.14 * (1 - sat);
    r = r + (r - avg) * vib;
    g = g + (g - avg) * vib;
    b = b + (b - avg) * vib;
    data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }

  ctx.putImageData(img, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG çıktısı oluşturulamadı.');
  return { blob, width: w, height: h };
}
