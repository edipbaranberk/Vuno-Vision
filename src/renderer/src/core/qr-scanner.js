/**
 * Vuno Vision — Offline QR & Barcode Reader
 * Uses `jsQR` (works 100% offline on all Windows machines, including small QR codes
 * embedded inside wider screenshots) plus Chromium `BarcodeDetector` if present.
 */

import jsQR from 'jsqr';
import { t } from './i18n.js';

function scanCanvasPatch(sourceCanvas, sx, sy, sw, sh, targetSize = 900) {
  const scale = Math.min(2.5, targetSize / Math.max(sw, sh));
  const cw = Math.max(64, Math.round(sw * scale));
  const ch = Math.max(64, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, cw, ch);
  const img = ctx.getImageData(0, 0, cw, ch);
  const hit = jsQR(img.data, cw, ch, { inversionAttempts: 'attemptBoth' });
  return hit && hit.data ? hit.data : null;
}

export async function scanBarcodes(bitmap) {
  if (!bitmap) throw new Error(t('msg.openImageFirst'));

  // 1. Try native BarcodeDetector first when supported
  if (typeof window.BarcodeDetector === 'function') {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats().catch(() => ['qr_code', 'ean_13', 'code_128']);
      const detector = new window.BarcodeDetector({ formats });
      const nativeHits = await detector.detect(bitmap);
      const valid = (nativeHits || []).filter((item) => item && item.rawValue);
      if (valid.length > 0) {
        return valid.map((item) => ({ format: item.format || 'qr_code', rawValue: item.rawValue }));
      }
    } catch (_) {
      // Fall through to pure-JS jsQR engine
    }
  }

  // 2. Pure-JS jsQR multi-scale + sub-region scan (catches QR codes inside full screenshots)
  const w = bitmap.width || bitmap.naturalWidth;
  const h = bitmap.height || bitmap.naturalHeight;
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  baseCanvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);

  const regions = [
    [0, 0, w, h],
    [0, 0, Math.round(w * 0.6), h],
    [Math.round(w * 0.4), 0, Math.round(w * 0.6), h],
    [Math.round(w * 0.15), Math.round(h * 0.1), Math.round(w * 0.7), Math.round(h * 0.8)],
  ];
  // Add 3x2 grid patches for small QR codes on large pages
  for (let gy = 0; gy < 2; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      regions.push([
        Math.round((gx * w) / 3),
        Math.round((gy * h) / 2),
        Math.round(w / 2),
        Math.round(h * 0.65),
      ]);
    }
  }

  for (const [rx, ry, rw, rh] of regions) {
    const cw = Math.min(w - rx, rw);
    const ch = Math.min(h - ry, rh);
    if (cw < 32 || ch < 32) continue;
    const val = scanCanvasPatch(baseCanvas, rx, ry, cw, ch, 1000);
    if (val) {
      return [{ format: 'qr_code', rawValue: val }];
    }
  }

  return [];
}
