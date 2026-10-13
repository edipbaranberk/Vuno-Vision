const fs = require('fs');
const path = require('path');

// Supported image extensions for V1
const SUPPORTED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.avif',
  '.bmp',
  '.ico',
  '.svg',
  '.heic',
  '.heif',
  '.tif',
  '.tiff',
  // Camera RAW Formats
  '.arw',
  '.srf',
  '.sr2',
  '.cr2',
  '.cr3',
  '.crw',
  '.nef',
  '.nrw',
  '.dng',
  '.raf',
  '.orf',
  '.rw2',
  '.pef',
]);

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

/**
 * Check if a file extension is supported
 * @param {string} ext 
 * @returns {boolean}
 */
function isSupportedExtension(ext) {
  if (!ext) return false;
  return SUPPORTED_EXTENSIONS.has(ext.toLowerCase());
}

/**
 * Validate and inspect a target file
 * @param {string} targetPath 
 */
async function inspectFile(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') {
    throw new Error('Geçersiz dosya yolu belirtildi.');
  }

  const resolvedPath = path.resolve(targetPath);
  const ext = path.extname(resolvedPath).toLowerCase();

  if (!isSupportedExtension(ext)) {
    throw new Error(`Desteklenmeyen dosya formatı: "${ext || 'Uzantısız'}". Desteklenen formatlar: JPG, PNG, GIF, WEBP, AVIF, HEIC, BMP, ICO, SVG, TIFF, Camera RAW.`);
  }

  let stats;
  try {
    stats = await fs.promises.stat(resolvedPath);
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error(`Dosya bulunamadı: "${resolvedPath}"`);
    } else if (err.code === 'EACCES') {
      throw new Error(`Dosyaya erişim izni reddedildi: "${resolvedPath}"`);
    }
    throw new Error(`Dosya okunamadı: ${err.message}`);
  }

  if (!stats.isFile()) {
    throw new Error(`Seçilen hedef bir dosya değil: "${resolvedPath}"`);
  }

  return {
    name: path.basename(resolvedPath),
    path: resolvedPath,
    dir: path.dirname(resolvedPath),
    ext,
    size: stats.size,
    mtime: stats.mtimeMs,
  };
}

/**
 * Scan directory containing target file and return naturally sorted list of images
 * @param {string} targetFilePath 
 */
async function scanDirectory(targetFilePath) {
  const currentFile = await inspectFile(targetFilePath);
  const dirPath = currentFile.dir;

  let entries;
  try {
    entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  } catch (err) {
    throw new Error(`Klasör okunamadı: "${dirPath}". (${err.message})`);
  }

  const supportedFiles = [];

  for (const entry of entries) {
    if (entry.isFile() || entry.isSymbolicLink()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (isSupportedExtension(ext)) {
        supportedFiles.push({
          name: entry.name,
          path: path.join(dirPath, entry.name),
          ext,
        });
      }
    }
  }

  // Windows natural sort (e.g. 1.jpg, 2.jpg, 10.jpg)
  supportedFiles.sort((a, b) => naturalCollator.compare(a.name, b.name));

  if (supportedFiles.length === 0) {
    throw new Error(`Klasörde desteklenen hiçbir görsel dosyası bulunamadı: "${dirPath}"`);
  }

  // Find index of target file
  const normalizedTarget = currentFile.path.toLowerCase();
  let currentIndex = supportedFiles.findIndex((f) => f.path.toLowerCase() === normalizedTarget);

  if (currentIndex === -1) {
    // If exact name casing mismatch occurred, default to 0
    currentIndex = 0;
  }

  return {
    current: currentFile,
    currentIndex,
    total: supportedFiles.length,
    files: supportedFiles,
    directory: dirPath,
  };
}

/**
 * Get detailed file stats (size, mtime) for all supported images in a directory
 * @param {string} dirPath 
 * @returns {Promise<{ directory: string, files: Array<{ name: string, path: string, ext: string, size: number, mtime: number }> }>}
 */
async function getDirectoryFileStats(dirPath) {
  if (!dirPath || typeof dirPath !== 'string') {
    throw new Error('Geçersiz klasör yolu belirtildi.');
  }

  const resolvedDir = path.resolve(dirPath);
  let dirStat;
  try {
    dirStat = await fs.promises.stat(resolvedDir);
  } catch (err) {
    throw new Error(`Klasör bulunamadı veya erişilemedi: "${resolvedDir}"`);
  }

  if (!dirStat.isDirectory()) {
    throw new Error(`Belirtilen hedef bir klasör değil: "${resolvedDir}"`);
  }

  let entries;
  try {
    entries = await fs.promises.readdir(resolvedDir, { withFileTypes: true });
  } catch (err) {
    throw new Error(`Klasör okunamadı: "${resolvedDir}". (${err.message})`);
  }

  const fileStats = [];
  for (const entry of entries) {
    if (entry.isFile() || entry.isSymbolicLink()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (isSupportedExtension(ext)) {
        const fullPath = path.join(resolvedDir, entry.name);
        try {
          const st = await fs.promises.stat(fullPath);
          fileStats.push({
            name: entry.name,
            path: fullPath,
            ext,
            size: st.size,
            mtime: st.mtimeMs,
          });
        } catch (_) {
          // Skip inaccessible file
        }
      }
    }
  }

  fileStats.sort((a, b) => naturalCollator.compare(a.name, b.name));

  return {
    directory: resolvedDir,
    files: fileStats,
  };
}

/**
 * Filter CLI argv array to find target file path
 * @param {string[]} argv 
 * @returns {string|null}
 */
function parseArgv(argv) {
  if (!Array.isArray(argv)) return null;

  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg || arg.startsWith('--') || arg.startsWith('-')) continue;
    
    // Ignore internal electron/node paths
    const lower = arg.toLowerCase();
    if (lower.endsWith('electron.exe') || lower === '.' || lower.endsWith('index.cjs')) continue;

    const ext = path.extname(arg).toLowerCase();
    if (isSupportedExtension(ext) || fs.existsSync(arg)) {
      return path.resolve(arg);
    }
  }

  return null;
}

module.exports = {
  isSupportedExtension,
  inspectFile,
  scanDirectory,
  getDirectoryFileStats,
  parseArgv,
  SUPPORTED_EXTENSIONS,
};

