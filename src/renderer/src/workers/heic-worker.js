/**
 * Vuno Vision - HEIC/HEIF Web Worker Decoder
 * Offloads libheif WASM decoding from the main thread.
 * Zero-copy transfers the decoded raw RGBA buffer back to the renderer.
 */

import decode from 'heic-decode';

self.onmessage = async (event) => {
  const { id, buffer } = event.data;

  if (!buffer || buffer.byteLength === 0) {
    self.postMessage({
      id,
      success: false,
      error: 'Boş veya geçersiz HEIC dosyası.',
    });
    return;
  }

  try {
    // Ensure Uint8Array wrapper around the ArrayBuffer so slice() is iterable
    const uint8 = new Uint8Array(buffer);
    const { width, height, data } = await decode({ buffer: uint8 });

    // Transfer the underlying ArrayBuffer with Zero-Copy
    self.postMessage(
      {
        id,
        success: true,
        width,
        height,
        data,
      },
      [data.buffer]
    );
  } catch (err) {
    self.postMessage({
      id,
      success: false,
      error: err.message || 'HEIC decode edilemedi.',
    });
  }
};
