const { shell } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { isSupportedExtension } = require('./file-system.cjs');
const { isPathAuthorized, authorizedDirectories } = require('./protocol.cjs');


/**
 * Compute SHA-256 hash of a file efficiently using streaming
 * @param {string} filePath 
 * @returns {Promise<string>}
 */
function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

/**
 * Find exact duplicates using size grouping + SHA-256 verification
 * @param {Array<{ path: string, size: number, name: string, mtime: number }>} files 
 * @returns {Promise<Array<{ hash: string, size: number, files: Array<{ path: string, name: string, size: number, mtime: number }> }>>}
 */
async function findExactDuplicates(files) {
  if (!Array.isArray(files) || files.length < 2) return [];

  // Group by file size
  const sizeMap = new Map();
  for (const file of files) {
    if (!file || typeof file.size !== 'number' || file.size <= 0) continue;
    let list = sizeMap.get(file.size);
    if (!list) {
      list = [];
      sizeMap.set(file.size, list);
    }
    list.push(file);
  }

  // Filter sizes that have at least 2 files (potential exact duplicates)
  const candidateGroups = [];
  for (const [size, candidateFiles] of sizeMap.entries()) {
    if (candidateFiles.length >= 2) {
      candidateGroups.push({ size, candidateFiles });
    }
  }

  const exactDuplicateGroups = [];

  // For candidates, compute SHA-256 and group by hash
  for (const group of candidateGroups) {
    const hashMap = new Map();
    for (const file of group.candidateFiles) {
      try {
        const sha256 = await computeFileSha256(file.path);
        let list = hashMap.get(sha256);
        if (!list) {
          list = [];
          hashMap.set(sha256, list);
        }
        list.push({ ...file, sha256 });
      } catch (_) {
        // Skip unreadable files
      }
    }

    for (const [hash, matchingFiles] of hashMap.entries()) {
      if (matchingFiles.length >= 2) {
        exactDuplicateGroups.push({
          hash,
          size: group.size,
          files: matchingFiles,
        });
      }
    }
  }

  return exactDuplicateGroups;
}

/**
 * Safely move a file to the OS Recycle Bin (Trash)
 * Enforces strict path traversal checks, directory authorization, and file extension validation.
 * NEVER deletes permanently.
 * @param {string} targetPath 
 * @param {Set<string>|null} authorizedDirs 
 * @returns {Promise<{ success: boolean, trashedPath?: string, error?: string }>}
 */
async function handleSafeTrashFile(targetPath, authorizedDirs = null) {
  if (!targetPath || typeof targetPath !== 'string') {
    return { success: false, error: 'Geçersiz dosya yolu.' };
  }

  // Security Guard 1: Prevent directory traversal
  if (targetPath.includes('..') || targetPath.includes('/.') || targetPath.includes('\\.')) {
    return { success: false, error: 'Güvenlik uyarısı: Dizin gezintisi (path traversal) tespit edildi.' };
  }

  const resolved = path.resolve(targetPath.trim());
  const resolvedLower = resolved.toLowerCase();

  // Security Guard 2: Must be an authorized directory if check is provided
  if (authorizedDirs && authorizedDirs.size > 0) {
    let isAuth = false;
    for (const authDir of authorizedDirs) {
      if (resolvedLower.startsWith(authDir)) {
        isAuth = true;
        break;
      }
    }
    if (!isAuth) {
      return { success: false, error: 'Güvenlik uyarısı: Yetkisiz klasördeki dosya silinemez.' };
    }
  }

  // Security Guard 3: Must be a supported image extension
  const ext = path.extname(resolved).toLowerCase();
  if (!isSupportedExtension(ext)) {
    return { success: false, error: `Güvenlik uyarısı: Yalnızca desteklenen görsel dosyaları taşınabilir ("${ext}").` };
  }

  // Security Guard 4: File must actually exist
  let stat;
  try {
    stat = await fs.promises.stat(resolved);
  } catch (err) {
    if (err.code === 'ENOENT') {
      return { success: false, error: 'Dosya bulunamadı veya daha önce silinmiş.' };
    }
    return { success: false, error: `Dosya durum bilgisi alınamadı: ${err.message}` };
  }

  if (!stat.isFile()) {
    return { success: false, error: 'Hedef bir dosya değil.' };
  }

  // Safe OS Recycle Bin move
  try {
    await shell.trashItem(resolved);
    return {
      success: true,
      trashedPath: resolved,
    };
  } catch (err) {
    return {
      success: false,
      error: `Geri Dönüşüm Kutusuna taşınamadı: ${err.message}`,
    };
  }
}

module.exports = {
  computeFileSha256,
  findExactDuplicates,
  handleSafeTrashFile,
};
