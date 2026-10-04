/**
 * Vuno Vision - Non-Destructive Export Engine
 * Step 9: Independent Export Canvas Render Pipeline, Format Encoding, and Memory Safety
 */

export class ExportEngine {
  /**
   * Normalize format name to standard 'jpeg' | 'png' | 'webp'
   * @param {string} format 
   * @returns {'jpeg' | 'png' | 'webp'}
   */
  static normalizeFormat(format) {
    if (!format) return 'jpeg';
    const lower = format.toLowerCase().trim();
    if (lower === 'png' || lower === 'image/png') return 'png';
    if (lower === 'webp' || lower === 'image/webp') return 'webp';
    return 'jpeg';
  }

  /**
   * Get MIME type for format
   * @param {string} format 
   * @returns {string}
   */
  static getMimeType(format) {
    const norm = ExportEngine.normalizeFormat(format);
    switch (norm) {
      case 'png': return 'image/png';
      case 'webp': return 'image/webp';
      case 'jpeg':
      default:
        return 'image/jpeg';
    }
  }

  /**
   * Get default file extension for format
   * @param {string} format 
   * @returns {string}
   */
  static getDefaultExtension(format) {
    const norm = ExportEngine.normalizeFormat(format);
    switch (norm) {
      case 'png': return '.png';
      case 'webp': return '.webp';
      case 'jpeg':
      default:
        return '.jpg';
    }
  }

  /**
   * Calculate output pixel dimensions based on original image size and edit state
   * (Independent of viewport zoom/pan)
   * @param {number} originalWidth 
   * @param {number} originalHeight 
   * @param {import('./edit-state.js').EditState} editState 
   * @returns {{ outWidth: number, outHeight: number, cropX: number, cropY: number, cropW: number, cropH: number }}
   */
  static calculateOutputDimensions(originalWidth, originalHeight, editState) {
    const W = originalWidth;
    const H = originalHeight;
    const crop = editState ? editState.crop : null;

    const cropX = crop ? Math.max(0, Math.round(crop.x * W)) : 0;
    const cropY = crop ? Math.max(0, Math.round(crop.y * H)) : 0;
    const cropW = crop ? Math.min(W - cropX, Math.max(1, Math.round(crop.width * W))) : W;
    const cropH = crop ? Math.min(H - cropY, Math.max(1, Math.round(crop.height * H))) : H;

    const rot = editState ? ((editState.rotation % 360) + 360) % 360 : 0;
    const isRotated90or270 = rot === 90 || rot === 270;

    const outWidth = isRotated90or270 ? cropH : cropW;
    const outHeight = isRotated90or270 ? cropW : cropH;

    return {
      outWidth,
      outHeight,
      cropX,
      cropY,
      cropW,
      cropH,
    };
  }

  /**
   * Render original ImageBitmap with EditState affine transforms to an offscreen canvas
   * @param {ImageBitmap|HTMLCanvasElement|HTMLImageElement} bitmap 
   * @param {import('./edit-state.js').EditState} editState 
   * @param {string} format 
   * @returns {HTMLCanvasElement}
   */
  static renderToOffscreenCanvas(bitmap, editState, format = 'jpeg') {
    if (!bitmap || !bitmap.width || !bitmap.height) {
      throw new Error('Geçersiz görsel verisi (ImageBitmap bulunamadı).');
    }

    const normFormat = ExportEngine.normalizeFormat(format);
    const { outWidth, outHeight, cropX, cropY, cropW, cropH } = ExportEngine.calculateOutputDimensions(
      bitmap.width,
      bitmap.height,
      editState
    );

    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;

    const ctx = canvas.getContext('2d', {
      alpha: normFormat === 'png' || normFormat === 'webp',
      willReadFrequently: false,
    });

    if (!ctx) {
      throw new Error('Canvas 2D render context oluşturulamadı.');
    }

    // High quality interpolation
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Clear background
    if (normFormat === 'jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outWidth, outHeight);
    } else {
      ctx.clearRect(0, 0, outWidth, outHeight);
    }

    ctx.save();

    // 1. Translate to center of output frame
    ctx.translate(outWidth / 2, outHeight / 2);

    // 2. Apply rotation + straighten
    const rot = editState ? ((editState.rotation % 360) + 360) % 360 : 0;
    const straighten = editState ? editState.straighten : 0;
    const totalAngleRad = ((rot + straighten) * Math.PI) / 180;
    if (totalAngleRad !== 0) {
      ctx.rotate(totalAngleRad);
    }

    // 3. Apply flip
    const flipX = editState ? editState.flipX : false;
    const flipY = editState ? editState.flipY : false;
    if (flipX || flipY) {
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    }

    // 4. Clip crop box if active (matches viewport.js preview clipping)
    if (editState && editState.crop) {
      ctx.beginPath();
      ctx.rect(-cropW / 2, -cropH / 2, cropW, cropH);
      ctx.clip();
    }

    // 5. Center of crop box in original image space
    const CX = cropX + cropW / 2;
    const CY = cropY + cropH / 2;

    // 6. Draw image centered
    ctx.drawImage(bitmap, -CX, -CY);

    ctx.restore();

    return canvas;
  }

  /**
   * Export an ImageBitmap with EditState to encoded binary ArrayBuffer
   * @param {ImageBitmap|HTMLCanvasElement} bitmap 
   * @param {import('./edit-state.js').EditState} editState 
   * @param {object} options 
   * @param {string} [options.format='jpeg'] 
   * @param {number} [options.quality=90] - 1 to 100 (hint for JPEG & WebP)
   * @param {function} [options.onProgress] - (stage: 'preparing'|'rendering'|'encoding'|'saving', detail?: string) => void
   * @returns {Promise<{ arrayBuffer: ArrayBuffer, width: number, height: number, size: number, format: string, mimeType: string, renderMs: number, encodeMs: number }>}
   */
  static async exportToBuffer(bitmap, editState, options = {}) {
    const {
      format = 'jpeg',
      quality = 90,
      onProgress,
    } = options;

    const normFormat = ExportEngine.normalizeFormat(format);
    const mimeType = ExportEngine.getMimeType(normFormat);

    // Normalize quality hint: 1..100 -> 0.01..1.0
    let qualityHint = undefined;
    if (normFormat === 'jpeg' || normFormat === 'webp') {
      const qNum = typeof quality === 'number' ? quality : 90;
      qualityHint = Math.max(0.01, Math.min(1.0, qNum > 1 ? qNum / 100 : qNum));
    }

    if (typeof onProgress === 'function') {
      onProgress('preparing', 'Dışa aktarma hazırlanıyor...');
    }

    // Step 1: Render transforms on offscreen canvas
    const tRender0 = performance.now();
    if (typeof onProgress === 'function') {
      onProgress('rendering', 'Görüntü dönüştürülüyor ve kırpılıyor...');
    }

    const canvas = ExportEngine.renderToOffscreenCanvas(bitmap, editState, normFormat);
    const renderMs = performance.now() - tRender0;
    const outWidth = canvas.width;
    const outHeight = canvas.height;

    // Step 2: Encode to Blob
    const tEncode0 = performance.now();
    if (typeof onProgress === 'function') {
      onProgress('encoding', `${normFormat.toUpperCase()} kodlanıyor...`);
    }

    let blob;
    try {
      blob = await new Promise((resolve, reject) => {
        canvas.toBlob((result) => {
          if (!result) {
            reject(new Error(`Görsel ${normFormat.toUpperCase()} formatına kodlanamadı.`));
          } else {
            resolve(result);
          }
        }, mimeType, qualityHint);
      });
    } finally {
      // Memory Safety: Immediately release canvas backing memory
      canvas.width = 0;
      canvas.height = 0;
    }

    // Strict WebP runtime verification
    if (normFormat === 'webp' && blob.type && blob.type !== 'image/webp') {
      throw new Error('Bu sistemde WebP dışa aktarma (encode) desteklenmiyor.');
    }

    const encodeMs = performance.now() - tEncode0;
    const arrayBuffer = await blob.arrayBuffer();

    return {
      arrayBuffer,
      width: outWidth,
      height: outHeight,
      size: arrayBuffer.byteLength,
      format: normFormat,
      mimeType,
      renderMs,
      encodeMs,
    };
  }

  /**
   * Generate default suggested filename based on original path
   * @param {string} originalPath 
   * @param {string} format 
   * @returns {string}
   */
  static suggestFileName(originalPath, format = 'jpeg') {
    const ext = ExportEngine.getDefaultExtension(format);
    if (!originalPath || typeof originalPath !== 'string') {
      return `photo_edited${ext}`;
    }

    // Handle forward and backward slashes for cross-platform robustness
    const lastSlash = Math.max(originalPath.lastIndexOf('/'), originalPath.lastIndexOf('\\'));
    const fullName = lastSlash >= 0 ? originalPath.slice(lastSlash + 1) : originalPath;
    const dir = lastSlash >= 0 ? originalPath.slice(0, lastSlash + 1) : '';

    const lastDot = fullName.lastIndexOf('.');
    const baseName = lastDot > 0 ? fullName.slice(0, lastDot) : fullName;

    return `${dir}${baseName}_edited${ext}`;
  }
}
