const { protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const { isRawExtension, extractRawPreview } = require('./raw-decoder.cjs');

// Whitelisted directories currently authorized for vuno:// access
const authorizedDirectories = new Set();

/**
 * Register the custom privileged scheme before app is ready
 */
function registerScheme() {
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

      // Normalize target path
      const targetPath = path.resolve(urlStr);
      const targetPathLower = targetPath.toLowerCase();

      // Guard 1: Verify path does not contain path traversal indicators
      if (urlStr.includes('..')) {
        return new Response('Forbidden: Path traversal detected', { status: 403 });
      }

      // Guard 2: Verify the file's parent directory is authorized
      const parentDir = path.dirname(targetPathLower);
      let isAuthorized = false;
      for (const authDir of authorizedDirectories) {
        if (targetPathLower.startsWith(authDir)) {
          isAuthorized = true;
          break;
        }
      }

      if (!isAuthorized) {
        return new Response('Forbidden: Unauthorized directory access', { status: 403 });
      }

      // Check if target is a camera RAW file
      const ext = path.extname(targetPathLower);
      if (isRawExtension(ext)) {
        try {
          const previewBuffer = await extractRawPreview(targetPath);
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

      // Stream the local file safely via Electron net.fetch
      const fileUrl = pathToFileURL(targetPath).toString();
      return await net.fetch(fileUrl);
    } catch (err) {
      return new Response(`Error reading file: ${err.message}`, { status: 500 });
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
  const normalized = path.resolve(filePath).toLowerCase();
  for (const authDir of authorizedDirectories) {
    if (normalized.startsWith(authDir)) {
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

