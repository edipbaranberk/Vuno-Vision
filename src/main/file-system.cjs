const fs = require('fs');
const path = require('path');

// Supported video extensions for lightweight gallery preview
const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.webm',
  '.mov',
]);

// Supported image & lightweight video extensions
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
  // Lightweight Video Preview Formats
  '.mp4',
  '.webm',
  '.mov',
]);

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

/**
 * Check if a file extension is a supported video format
 * @param {string} ext 
 * @returns {boolean}
 */
function isVideoExtension(ext) {
  if (!ext) return false;
  return VIDEO_EXTENSIONS.has(ext.toLowerCase());
}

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
      const missing = new Error(`Dosya bulunamadı: "${resolvedPath}"`);
      missing.code = 'ENOENT';
      throw missing;
    } else if (err.code === 'EACCES') {
      const denied = new Error(`Dosyaya erişim izni reddedildi: "${resolvedPath}"`);
      denied.code = 'EACCES';
      throw denied;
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
    isVideo: isVideoExtension(ext),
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
          isVideo: isVideoExtension(ext),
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
/**
 * Keep gallery entries that are still on disk.
 * ENOENT entries are dropped. Other access errors stay so the caller can report them.
 * @param {Array<{ path: string, name?: string, ext?: string }>} files
 * @returns {Promise<Array<{ path: string, name?: string, ext?: string }>>}
 */
async function partitionExistingFiles(files) {
  if (!Array.isArray(files) || files.length === 0) return [];

  const checks = await Promise.all(files.map(async (file) => {
    if (!file || typeof file.path !== 'string' || !file.path) return null;
    try {
      await fs.promises.access(file.path);
      return file;
    } catch (err) {
      if (err && err.code === 'ENOENT') return null;
      return file;
    }
  }));

  return checks.filter(Boolean);
}

/**
 * Walk the original list from startIndex and return the first path that still exists.
 * @param {Array<{ path: string }>} files
 * @param {string[]} alivePaths
 * @param {number} startIndex
 * @param {number} step 1 for next, -1 for previous
 * @returns {string|null}
 */
function pickSurvivorPath(files, alivePaths, startIndex, step) {
  if (!Array.isArray(files) || files.length === 0) return null;

  const alive = new Set((alivePaths || []).map((entry) => String(entry).toLowerCase()));
  const total = files.length;
  const direction = step < 0 ? -1 : 1;
  const start = Number.isInteger(startIndex) ? startIndex : 0;

  for (let offset = 0; offset < total; offset++) {
    const index = ((start + direction * offset) % total + total) % total;
    const file = files[index];
    if (file && alive.has(String(file.path).toLowerCase())) {
      return file.path;
    }
  }

  return null;
}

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

/**
 * True when filePath is the directory itself or a file inside it.
 * A sibling such as "photos-private" does not match an authorized "photos" folder.
 * @param {string} filePath
 * @param {string} directory
 * @returns {boolean}
 */
function isPathInsideDirectory(filePath, directory) {
  if (!filePath || !directory || typeof filePath !== 'string' || typeof directory !== 'string') {
    return false;
  }
  const normalized = path.resolve(filePath).toLowerCase();
  const root = path.resolve(directory).toLowerCase();
  if (normalized === root) return true;
  const prefix = root.endsWith(path.sep) ? root : root + path.sep;
  return normalized.startsWith(prefix);
}

module.exports = {
  isSupportedExtension,
  isVideoExtension,
  inspectFile,
  scanDirectory,
  getDirectoryFileStats,
  partitionExistingFiles,
  pickSurvivorPath,
  isPathInsideDirectory,
  parseArgv,
  SUPPORTED_EXTENSIONS,
  VIDEO_EXTENSIONS,
};

