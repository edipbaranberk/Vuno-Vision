/**
 * Vuno Vision - Fast Anonymous Image Uploader (ShareX Parity)
 * Uploads images to tmpfiles.org with automatic uguu.se fallback.
 * Automatically copies the direct link to the Windows clipboard
 * and triggers a native Windows notification.
 */

const { clipboard, Notification } = require('electron');
const fs = require('fs');
const path = require('path');

/**
 * Upload an image buffer or dataUrl to an anonymous host and copy the direct link.
 * @param {string|Buffer} dataUrlOrBuffer 
 * @param {string} [filename='vuno_capture.png'] 
 * @returns {Promise<{ success: boolean, url?: string, error?: string }>}
 */
async function uploadImage(dataUrlOrBuffer, filename = 'vuno_capture.png') {
  try {
    let buffer;
    let mimeType = 'image/png';
    if (typeof dataUrlOrBuffer === 'string') {
      const header = dataUrlOrBuffer.match(/^data:([^;,]+)/);
      if (header) mimeType = header[1];
      const b64Idx = dataUrlOrBuffer.indexOf(';base64,');
      const base64Data = b64Idx !== -1 
        ? dataUrlOrBuffer.slice(b64Idx + 8) 
        : dataUrlOrBuffer.replace(/^data:[^,]*,/, '');
      buffer = Buffer.from(base64Data, 'base64');
    } else {
      buffer = dataUrlOrBuffer;
    }

    const isVideo = mimeType.startsWith('video/');
    const uploadTimeoutMs = isVideo ? 120000 : 9000;
    const blob = new Blob([buffer], { type: mimeType });
    let directUrl = null;

    // Primary Provider: tmpfiles.org
    try {
      const formData = new FormData();
      formData.append('file', blob, filename);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), uploadTimeoutMs);

      const response = await fetch('https://tmpfiles.org/api/v1/upload', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const json = await response.json();
        if (json && json.status === 'success' && json.data && json.data.url) {
          directUrl = json.data.url.replace('tmpfiles.org/', 'tmpfiles.org/dl/');
        }
      }
    } catch (primaryErr) {
      console.warn('tmpfiles.org upload failed, trying fallback provider (uguu.se):', primaryErr.message);
    }

    // Fallback Provider: uguu.se
    if (!directUrl) {
      try {
        const fallbackForm = new FormData();
        fallbackForm.append('files[]', blob, filename);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), uploadTimeoutMs);

        const fbResponse = await fetch('https://uguu.se/upload', {
          method: 'POST',
          body: fallbackForm,
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (fbResponse.ok) {
          const json = await fbResponse.json();
          if (json && json.success && json.files && json.files[0] && json.files[0].url) {
            directUrl = json.files[0].url;
          }
        }
      } catch (fallbackErr) {
        console.warn('uguu.se fallback upload also failed:', fallbackErr.message);
      }
    }

    if (!directUrl) {
      throw new Error('Görsel sunucuya yüklenemedi. Lütfen internet bağlantınızı kontrol edin.');
    }

    // Copy to clipboard
    try {
      clipboard.writeText(directUrl);
    } catch (_) {}

    // Show native Windows Toast Notification
    try {
      if (Notification.isSupported()) {
        let iconPath = path.join(__dirname, '../../build/icon.ico');
        if (!fs.existsSync(iconPath) && process.resourcesPath) {
          iconPath = path.join(process.resourcesPath, 'icon.ico');
        }
        const notif = new Notification({
          title: isVideo ? 'Vuno Vision • Video Yüklendi! ☁️' : 'Vuno Vision • Görsel Yüklendi! ☁️',
          body: `Bağlantı panoya kopyalandı:\n${directUrl}`,
          icon: fs.existsSync(iconPath) ? iconPath : undefined,
          silent: false,
        });
        notif.show();
      }
    } catch (_) {}

    return { success: true, url: directUrl };
  } catch (err) {
    console.error('Image upload failed:', err);
    return { success: false, error: err.message };
  }
}

module.exports = {
  uploadImage,
};
