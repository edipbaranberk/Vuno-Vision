const electron = require('electron');
const protocol = electron && typeof electron === 'object' ? electron.protocol : null;
const net = electron && typeof electron === 'object' ? electron.net : null;
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { pathToFileURL } = require('url');
const { isRawExtension, extractRawPreview } = require('./raw-decoder.cjs');
const { isPathInsideDirectory } = require('./file-system.cjs');

const VIDEO_MIME_MAP = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

// Whitelisted directories currently authorized for vuno:// access
const authorizedDirectories = new Set();

/**
 * Register the custom privileged scheme before app is ready
 */
function registerScheme() {
  if (!protocol || typeof protocol.registerSchemesAsPrivileged !== 'function') {
    return;
  }
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'vuno',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
      },
    },
  ]);
}

/**
 * Authorize a directory for vuno:// requests
 * @param {string} dirPath 
 */
function authorizeDirectory(dirPath) {
  if (dirPath && typeof dirPath === 'string') {
    const normalized = path.resolve(dirPath).toLowerCase();
    authorizedDirectories.add(normalized);
  }
}

/**
 * Setup the vuno:// protocol handler
 * Enforces strict path traversal checks and directory authorization.
 */
function setupProtocolHandler() {
  if (!protocol || typeof protocol.handle !== 'function') return;
  protocol.handle('vuno', async (request) => {
    try {
      // URL format: vuno://file/C:/Photos/image.png or vuno://C:/Photos/image.png
      let urlStr = decodeURIComponent(request.url);
      
      // Strip scheme
      urlStr = urlStr.replace(/^vuno:\/\//, '');
      if (urlStr.startsWith('file/')) {
        urlStr = urlStr.slice(5);
      } else if (urlStr.startsWith('file\\')) {
        urlStr = urlStr.slice(5);
      }

      // Normalize, then resolve symlinks. Authorization is checked on the real path,
      // so "photos\..\secret" and a symlink that leaves the folder are both rejected.
      const requestedPath = path.resolve(urlStr);

      let realPath;
      try {
        realPath = await fs.promises.realpath(requestedPath);
      } catch (accessErr) {
        if (accessErr && accessErr.code === 'ENOENT') {
          return new Response('Not Found', { status: 404, statusText: 'Not Found' });
        }
        if (accessErr && accessErr.code === 'EACCES') {
          return new Response('Forbidden', { status: 403, statusText: 'Forbidden' });
        }
        return new Response('Read failed', { status: 500 });
      }

      if (!isPathAuthorized(realPath)) {
        return new Response('Forbidden', { status: 403 });
      }

      let fileStat;
      try {
        fileStat = await fs.promises.stat(realPath);
      } catch (accessErr) {
        if (accessErr && accessErr.code === 'ENOENT') {
          return new Response('Not Found', { status: 404, statusText: 'Not Found' });
        }
        return new Response('Read failed', { status: 500 });
      }
      if (!fileStat.isFile()) {
        return new Response('Forbidden', { status: 403 });
      }

      // Check if target is a camera RAW file
      const ext = path.extname(realPath).toLowerCase();
      if (isRawExtension(ext)) {
        try {
          const previewBuffer = await extractRawPreview(realPath);
          return new Response(previewBuffer, {
            status: 200,
            headers: {
              'Content-Type': 'image/jpeg',
              'Content-Length': previewBuffer.length.toString(),
            },
          });
        } catch (_) {
          // If preview extraction failed, fallback to native fetch
        }
      }

      // Check if target is a video file and support HTTP Range (206 Partial Content) for instant seeking
      if (VIDEO_MIME_MAP[ext]) {
        const mimeType = VIDEO_MIME_MAP[ext];
        const totalSize = fileStat.size;
        const rangeHeader = request.headers.get('range') || request.headers.get('Range');

        if (rangeHeader) {
          const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
          if (match) {
            const start = match[1] ? parseInt(match[1], 10) : 0;
            const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
            if (start >= totalSize || start > end) {
              return new Response(null, {
                status: 416,
                headers: { 'Content-Range': `bytes */${totalSize}` },
              });
            }
            const chunkSize = end - start + 1;
            const nodeStream = fs.createReadStream(realPath, { start, end });
            return new Response(Readable.toWeb(nodeStream), {
              status: 206,
              headers: {
                'Content-Range': `bytes ${start}-${end}/${totalSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': String(chunkSize),
                'Content-Type': mimeType,
              },
            });
          }
        }

        const nodeStream = fs.createReadStream(realPath);
        return new Response(Readable.toWeb(nodeStream), {
          status: 200,
          headers: {
            'Accept-Ranges': 'bytes',
            'Content-Length': String(totalSize),
            'Content-Type': mimeType,
          },
        });
      }

      // Stream the local file safely via Electron net.fetch
      const fileUrl = pathToFileURL(realPath).toString();
      return await net.fetch(fileUrl);
    } catch (err) {
      return new Response('Read failed', { status: 500 });
    }
  });
}

/**
 * Check if a file path is within any authorized directory
 * @param {string} filePath 
 * @returns {boolean}
 */
function isPathAuthorized(filePath) {
  if (!filePath || typeof filePath !== 'string') return false;
  for (const authDir of authorizedDirectories) {
    if (isPathInsideDirectory(filePath, authDir)) {
      return true;
    }
  }
  return false;
}

module.exports = {
  registerScheme,
  setupProtocolHandler,
  authorizeDirectory,
  isPathAuthorized,
  authorizedDirectories,
};

