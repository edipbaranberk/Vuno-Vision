const { dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');

// Supported export extensions whitelist
const ALLOWED_EXPORT_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);

// Format to default extension mapping
const FORMAT_DEFAULT_EXT = {
  jpeg: '.jpg',
  jpg: '.jpg',
  png: '.png',
  webp: '.webp',
  pdf: '.pdf',
};

// Disallowed dangerous/executable/script extensions
const BLOCKED_DANGEROUS_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.ps1', '.psm1',
  '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh',
  '.scr', '.pif', '.com', '.msi', '.msp', '.dll',
  '.cpl', '.reg', '.hta', '.jar'
]);

/**
 * Validate and sanitize an export file path
 * @param {string} targetPath 
 * @param {string} originalPath 
 * @param {string} format 
 * @returns {{ valid: boolean, sanitizedPath?: string, error?: string }}
 */
function validateExportPath(targetPath, originalPath, format) {
  if (!targetPath || typeof targetPath !== 'string') {
    return { valid: false, error: 'Geçersiz dosya yolu belirtildi.' };
  }

  // Prevent directory traversal indicators in raw targetPath
  if (targetPath.includes('..') || targetPath.includes('/.') || targetPath.includes('\\.')) {
    return { valid: false, error: 'Güvenlik uyarısı: Dizin gezintisi (path traversal) göstergelerine izin verilmez.' };
  }

  const trimmed = targetPath.trim();
  const resolved = path.resolve(trimmed);

  // Prevent empty or dot filenames
  const baseName = path.basename(resolved);
  if (!baseName || baseName === '.' || baseName === '..') {
    return { valid: false, error: 'Geçersiz dosya adı.' };
  }

  // Check for dangerous or script extensions (including compound names like photo.jpg.exe)
  const lowerBase = baseName.toLowerCase();
  const parts = lowerBase.split('.');
  for (let i = 1; i < parts.length; i++) {
    const extSegment = '.' + parts[i];
    if (BLOCKED_DANGEROUS_EXTS.has(extSegment)) {
      return { valid: false, error: 'Güvenlik uyarısı: Çalıştırılabilir veya betik dosya uzantılarına izin verilmez.' };
    }
  }

  // Normalize extension if missing or mismatched
  const ext = path.extname(resolved).toLowerCase();
  const expectedExt = FORMAT_DEFAULT_EXT[format ? format.toLowerCase() : 'jpeg'] || '.jpg';
  let finalPath = resolved;

  if (!ALLOWED_EXPORT_EXTS.has(ext)) {
    // Append or replace extension with the expected format extension
    finalPath = resolved + expectedExt;
  } else {
    // If format is png but user gave .jpg, correct to .png
    const fmtLower = format ? format.toLowerCase() : 'jpeg';
    if (fmtLower === 'png' && (ext === '.jpg' || ext === '.jpeg')) {
      finalPath = resolved.slice(0, -ext.length) + '.png';
    } else if ((fmtLower === 'jpeg' || fmtLower === 'jpg') && ext === '.png') {
      finalPath = resolved.slice(0, -ext.length) + '.jpg';
    } else if (fmtLower === 'webp' && ext !== '.webp') {
      finalPath = resolved.slice(0, -ext.length) + '.webp';
    }
  }

  // CRITICAL RULE: Never overwrite original file
  if (originalPath && typeof originalPath === 'string') {
    let resolvedOriginal = path.resolve(originalPath.trim());
    let canonicalOriginal = resolvedOriginal.toLowerCase();
    try {
      if (fs.existsSync(resolvedOriginal)) {
        canonicalOriginal = fs.realpathSync(resolvedOriginal).toLowerCase();
      }
    } catch (_) {}

    let canonicalFinal = path.resolve(finalPath).toLowerCase();
    try {
      if (fs.existsSync(finalPath)) {
        canonicalFinal = fs.realpathSync(finalPath).toLowerCase();
      }
    } catch (_) {}

    if (canonicalFinal === canonicalOriginal || path.resolve(finalPath).toLowerCase() === resolvedOriginal.toLowerCase()) {
      return {
        valid: false,
        error: 'Orijinal dosyanın üzerine yazılamaz. Lütfen farklı bir dosya adı seçin (örn: dosya_edited.jpg).',
      };
    }
  }

  return { valid: true, sanitizedPath: finalPath };
}

/**
 * Show native Windows Save Dialog
 * @param {import('electron').BrowserWindow} parentWindow 
 * @param {object} options 
 */
async function handleShowSaveDialog(parentWindow, options = {}) {
  const { defaultPath, format = 'jpeg', title, filters: customFilters } = options;

  const filters = Array.isArray(customFilters) && customFilters.length > 0
    ? customFilters
    : [
        { name: 'JPEG Görseli (*.jpg, *.jpeg)', extensions: ['jpg', 'jpeg'] },
        { name: 'PNG Görseli (*.png)', extensions: ['png'] },
        { name: 'WebP Görseli (*.webp)', extensions: ['webp'] },
      ];

  if (!customFilters) {
    // Reorder filters so selected format is default
    const fmt = format.toLowerCase();
    if (fmt === 'png') {
      const [pngFilter] = filters.splice(1, 1);
      filters.unshift(pngFilter);
    } else if (fmt === 'webp') {
      const [webpFilter] = filters.splice(2, 1);
      filters.unshift(webpFilter);
    }
  }

  const result = await dialog.showSaveDialog(parentWindow, {
    title: title || 'Görseli Farklı Kaydet',
    defaultPath: defaultPath || 'photo_edited.jpg',
    filters,
    properties: ['showOverwriteConfirmation', 'createDirectory'],
  });

  return {
    canceled: result.canceled,
    filePath: result.filePath,
  };
}

/**
 * Securely write exported image buffer to disk
 * @param {object} params 
 * @returns {Promise<{ success: boolean, savedPath?: string, size?: number, error?: string }>}
 */
async function handleSaveExportedFile(params) {
  const p = params || {};
  const filePath = p.filePath || p.targetPath;
  const originalPath = p.originalPath;
  const format = p.format || (filePath && String(filePath).toLowerCase().endsWith('.png') ? 'png' : 'jpeg');
  let buffer = p.buffer;
  if (!buffer && typeof p.base64Data === 'string') {
    buffer = Buffer.from(p.base64Data, 'base64');
  }

  const validation = validateExportPath(filePath, originalPath, format);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  const targetPath = validation.sanitizedPath;

  if (!buffer) {
    return { success: false, error: 'Boş görüntü verisi (Buffer bulunamadı).' };
  }

  try {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      await fs.promises.mkdir(dir, { recursive: true });
    }

    const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    await fs.promises.writeFile(targetPath, nodeBuffer);

    return {
      success: true,
      savedPath: targetPath,
      size: nodeBuffer.byteLength,
    };
  } catch (err) {
    if (err.code === 'EACCES' || err.code === 'EPERM') {
      return { success: false, error: `Dosya yazma izni reddedildi: "${targetPath}"` };
    }
    return { success: false, error: `Dosya kaydedilemedi: ${err.message}` };
  }
}

/**
 * Safely reveal item in Windows File Explorer
 * @param {string} targetPath 
 */
function handleShowInFolder(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return false;
  try {
    const resolved = path.resolve(targetPath);
    if (fs.existsSync(resolved)) {
      shell.showItemInFolder(resolved);
      return true;
    }
  } catch (_) {}
  return false;
}

module.exports = {
  validateExportPath,
  handleShowSaveDialog,
  handleSaveExportedFile,
  handleShowInFolder,
  ALLOWED_EXPORT_EXTS,
};
