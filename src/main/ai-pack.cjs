/**
 * Vuno Vision — Optional Local AI Pack Manager
 * Downloads, verifies (SHA-256), and manages optional local AI models in userData/ai-pack
 * so the core installer remains lightweight (~84 MB).
 */

const { app, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');
const crypto = require('crypto');

const AI_PACK_BASE_URL = 'https://github.com/edipbaranberk/vunera-releases/releases/download/vision-ai-pack/';
const MANIFEST_URL = AI_PACK_BASE_URL + 'manifest.json';

function getAiPackDir() {
  return path.join(app.getPath('userData'), 'ai-pack');
}

function getLocalManifestPath() {
  return path.join(getAiPackDir(), 'installed.json');
}

function getHttpModule(url) {
  return url.startsWith('https:') ? https : http;
}

function fetchJson(url, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    const mod = getHttpModule(url);
    const req = mod.get(url, { timeout: 15000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        fetchJson(nextUrl, redirectsLeft - 1).then(resolve, reject);
        return;
      }
      if (res.statusCode === 404) {
        res.resume();
        resolve({ statusCode: 404, data: null });
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve({ statusCode: 200, data: JSON.parse(raw) });
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', reject);
  });
}

function downloadFileWithSha256(url, destPath, expectedSha256, onProgress, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    const mod = getHttpModule(url);
    const req = mod.get(url, { timeout: 30000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        downloadFileWithSha256(nextUrl, destPath, expectedSha256, onProgress, redirectsLeft - 1).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }

      const partPath = destPath + '.part';
      const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
      let receivedBytes = 0;
      const hash = crypto.createHash('sha256');
      const out = fs.createWriteStream(partPath);
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        out.destroy();
        fs.unlink(partPath, () => {});
        reject(err);
      };

      res.on('data', (chunk) => {
        receivedBytes += chunk.length;
        hash.update(chunk);
        if (onProgress) onProgress(receivedBytes, totalBytes);
      });
      res.on('error', fail);
      out.on('error', fail);
      out.on('finish', () => {
        if (settled) return;
        const actualSha = hash.digest('hex').toLowerCase();
        if (expectedSha256 && actualSha !== String(expectedSha256).toLowerCase()) {
          fail(new Error('SHA-256 verification failed'));
          return;
        }
        fs.rename(partPath, destPath, (renameErr) => {
          if (renameErr) {
            fail(renameErr);
            return;
          }
          settled = true;
          resolve({ bytes: receivedBytes, sha256: actualSha });
        });
      });

      res.pipe(out);
    });
    req.on('timeout', () => {
      req.destroy(new Error('Download timeout'));
    });
    req.on('error', reject);
  });
}

async function getLocalStatus() {
  const dir = getAiPackDir();
  const manifestPath = getLocalManifestPath();
  if (!fs.existsSync(manifestPath)) {
    return { installed: false, version: null, totalBytes: 0, files: [], dir };
  }
  try {
    const raw = await fs.promises.readFile(manifestPath, 'utf8');
    const data = JSON.parse(raw);
    const files = Array.isArray(data.files) ? data.files : [];
    let totalBytes = 0;
    for (const file of files) {
      const target = path.join(dir, path.basename(file.name || ''));
      if (!target || !fs.existsSync(target)) {
        return { installed: false, version: null, totalBytes: 0, files: [], dir };
      }
      const st = await fs.promises.stat(target);
      totalBytes += st.size;
    }
    return {
      installed: files.length > 0,
      version: data.version || '1.0.0',
      totalBytes,
      files,
      dir,
    };
  } catch {
    return { installed: false, version: null, totalBytes: 0, files: [], dir };
  }
}

let isDownloading = false;
let aiPackIpcRegistered = false;

function setupAiPackIPC(getWindow) {
  if (aiPackIpcRegistered) return;
  aiPackIpcRegistered = true;
  ipcMain.handle('ai-pack:status', async (_event, opts = {}) => {
    const local = await getLocalStatus();
    if (!opts?.checkRemote) {
      return local;
    }
    try {
      const res = await fetchJson(MANIFEST_URL);
      if (res.statusCode === 404 || !res.data) {
        return { ...local, remoteAvailable: false, notPublished: true };
      }
      const files = Array.isArray(res.data.files) ? res.data.files : [];
      const remoteSizeBytes = files.reduce((acc, f) => acc + (Number(f.size) || 0), 0);
      return {
        ...local,
        remoteAvailable: files.length > 0,
        notPublished: files.length === 0,
        remoteVersion: res.data.version || '1.0.0',
        remoteSizeBytes,
      };
    } catch (err) {
      return { ...local, remoteAvailable: false, error: err.message };
    }
  });

  ipcMain.handle('ai-pack:download', async () => {
    if (isDownloading) {
      return { success: false, error: 'Download already in progress' };
    }
    isDownloading = true;
    const sendProgress = (payload) => {
      const win = typeof getWindow === 'function' ? getWindow() : null;
      if (win && !win.isDestroyed()) {
        win.webContents.send('ai-pack:progress', payload);
      }
    };

    try {
      const manifestRes = await fetchJson(MANIFEST_URL);
      if (manifestRes.statusCode === 404 || !manifestRes.data) {
        return { success: false, notPublished: true };
      }

      const manifest = manifestRes.data;
      const files = Array.isArray(manifest.files) ? manifest.files : [];
      if (files.length === 0) {
        return { success: false, notPublished: true };
      }

      const dir = getAiPackDir();
      await fs.promises.mkdir(dir, { recursive: true });

      const totalExpected = files.reduce((acc, f) => acc + (Number(f.size) || 0), 0);
      let completedBytes = 0;
      let lastPercent = -1;
      const installedFiles = [];

      for (const item of files) {
        const safeName = path.basename(String(item.name || ''));
        if (!safeName) continue;
        const fileUrl = item.url ? new URL(item.url, AI_PACK_BASE_URL).toString() : (AI_PACK_BASE_URL + encodeURIComponent(safeName));
        const destPath = path.join(dir, safeName);

        const result = await downloadFileWithSha256(
          fileUrl,
          destPath,
          item.sha256 || null,
          (received, fileTotal) => {
            const denom = totalExpected || (completedBytes + fileTotal);
            const pct = denom > 0 ? Math.min(99, Math.floor(((completedBytes + received) / denom) * 100)) : 0;
            if (pct !== lastPercent) {
              lastPercent = pct;
              sendProgress({ percent: pct, currentFile: safeName });
            }
          }
        );

        completedBytes += result.bytes;
        installedFiles.push({ name: safeName, size: result.bytes, sha256: result.sha256 });
      }

      const localMeta = {
        version: manifest.version || '1.0.0',
        installedAt: new Date().toISOString(),
        files: installedFiles,
      };
      await fs.promises.writeFile(getLocalManifestPath(), JSON.stringify(localMeta, null, 2), 'utf8');
      sendProgress({ percent: 100, currentFile: '' });

      return {
        success: true,
        version: localMeta.version,
        totalBytes: completedBytes,
      };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      isDownloading = false;
    }
  });

  ipcMain.handle('ai-pack:remove', async () => {
    try {
      const dir = getAiPackDir();
      if (fs.existsSync(dir)) {
        await fs.promises.rm(dir, { recursive: true, force: true });
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('ai-pack:readFile', async (_event, fileName) => {
    const safeName = path.basename(String(fileName || ''));
    if (!safeName) return null;
    const targetPath = path.join(getAiPackDir(), safeName);
    if (!fs.existsSync(targetPath)) return null;
    return await fs.promises.readFile(targetPath);
  });
}

module.exports = { setupAiPackIPC, getAiPackDir };
