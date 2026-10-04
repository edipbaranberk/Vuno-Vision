/**
 * Vuno Vision - GPU-Accelerated Image Decoder
 * Utilizes createImageBitmap off the main thread with EXIF auto-orientation.
 */

/**
 * Fallback loader using HTMLImageElement (e.g. for SVG or special vector formats)
 * @param {Blob} blob 
 * @returns {Promise<{ bitmap: ImageBitmap, width: number, height: number }>}
 */
function loadViaImageElement(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = async () => {
      URL.revokeObjectURL(url);
      try {
        const bitmap = await createImageBitmap(img);
        resolve({
          bitmap,
          width: img.naturalWidth || bitmap.width,
          height: img.naturalHeight || bitmap.height,
        });
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(new Error(`Görsel yüklenemedi: ${e.message || 'Bilinmeyen format hatası'}`));
    };

    img.src = url;
  });
}

/**
 * Load and decode an image from the local filesystem via vuno:// protocol
 * @param {string} filePath - Absolute path to target image
 * @returns {Promise<{ bitmap: ImageBitmap, width: number, height: number }>}
 */
export async function decodeImage(filePath) {
  if (!filePath) {
    throw new Error('Geçersiz dosya yolu belirtildi.');
  }

  const safePath = filePath.replace(/\\/g, '/');
  const url = `vuno://file/${encodeURI(safePath)}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Dosya okunamadı (${response.status}: ${response.statusText})`);
  }

  const blob = await response.blob();

  // HEIC/HEIF check: if MIME or extension is HEIC, check if native can decode
  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
  const isHeic = ext === '.heic' || ext === '.heif';

  try {
    // createImageBitmap with hardware EXIF orientation handling
    const bitmap = await createImageBitmap(blob, {
      imageOrientation: 'from-image',
      premultiplyAlpha: 'default',
      colorSpaceConversion: 'default',
    });

    return {
      bitmap,
      width: bitmap.width,
      height: bitmap.height,
    };
  } catch (err) {
    if (isHeic) {
      throw new Error(`HEIC/HEIF formatı tespit edildi. Donanım seviyesinde çözülemedi.`);
    }

    // Attempt fallback via HTMLImageElement (e.g. for SVG / XML graphics)
    return await loadViaImageElement(blob);
  }
}
