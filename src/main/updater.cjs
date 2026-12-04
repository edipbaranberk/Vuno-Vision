/**
 * Vuno Vision - Güncelleme modülü.
 * Sunucudaki version.json manifestini okur, sürüm karşılaştırır, kurulum
 * paketini indirir (SHA-256 doğrulamalı) ve sessizce kurup uygulamayı yeniden başlatır.
 */
const { app, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const http = require('http');
const { spawn } = require('child_process');

// Yayınlanan sürüm manifesti (vunera.info -> GitHub Releases, Türkiye'de engelsiz).
const UPDATE_MANIFEST_URL = 'https://www.vunera.info/dl/vuno-vision-version.json';

function parseVersion(value) {
  return String(value || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
}

function isNewerVersion(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

async function fetchManifest() {
  const sep = UPDATE_MANIFEST_URL.includes('?') ? '&' : '?';
  const res = await fetch(`${UPDATE_MANIFEST_URL}${sep}t=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache' },
  });
  if (!res.ok) throw new Error(`Sunucuya ulaşılamadı (HTTP ${res.status})`);
  return await res.json();
}

function downloadSetupFile(url, setupPath, onProgress, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    if (maxRedirects <= 0) {
      return reject(new Error('Çok fazla yönlendirme (redirect loop).'));
    }

    const client = url.startsWith('https:') ? https : http;
    const req = client.get(url, { headers: { 'Cache-Control': 'no-cache' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const nextUrl = new URL(res.headers.location, url).href;
        return downloadSetupFile(nextUrl, setupPath, onProgress, maxRedirects - 1).then(resolve, reject);
      }

      if (res.statusCode !== 200) {
        return reject(new Error(`İndirme başarısız (HTTP ${res.statusCode})`));
      }

      const total = Number(res.headers['content-length']) || 0;
      let received = 0;
      let lastProgressPercent = -1;

      const hash = crypto.createHash('sha256');
      const fileStream = fs.createWriteStream(setupPath);

      res.on('data', (chunk) => {
        received += chunk.length;
        hash.update(chunk);
        if (total > 0 && typeof onProgress === 'function') {
          const percent = Math.round((received / total) * 100);
          if (percent !== lastProgressPercent) {
            lastProgressPercent = percent;
            onProgress(received, total, percent);
          }
        }
      });

      res.pipe(fileStream);

      fileStream.on('finish', () => {
        fileStream.close(() => {
          resolve({
            received,
            total,
            sha256: hash.digest('hex').toLowerCase(),
          });
        });
      });

      fileStream.on('error', (err) => {
        fs.rmSync(setupPath, { force: true });
        reject(err);
      });

      res.on('error', (err) => {
        fileStream.close(() => {
          fs.rmSync(setupPath, { force: true });
          reject(err);
        });
      });
    });

    req.on('error', (err) => {
      fs.rmSync(setupPath, { force: true });
      reject(err);
    });

    req.setTimeout(120000, () => {
      req.destroy(new Error('İndirme zaman aşımına uğradı (120s).'));
    });
  });
}

let updaterIpcRegistered = false;

function setupUpdaterIPC(getWindow) {
  if (updaterIpcRegistered) return;
  updaterIpcRegistered = true;
  ipcMain.handle('update:check', async () => {
    const current = app.getVersion();
    try {
      const manifest = await fetchManifest();
      return {
        success: true,
        currentVersion: current,
        latestVersion: manifest.version,
        updateAvailable: isNewerVersion(manifest.version, current),
        notes: manifest.notes || '',
        size: manifest.size || 0,
        mandatory: !!manifest.mandatory,
      };
    } catch (err) {
      return { success: false, error: err.message, currentVersion: current };
    }
  });

  ipcMain.handle('update:downloadAndInstall', async () => {
    const win = getWindow();
    try {
      const manifest = await fetchManifest();
      if (!manifest.url) throw new Error('Manifestte indirme adresi (url) yok.');

      const setupPath = path.join(app.getPath('temp'), `VunoVision-Setup-${manifest.version}.exe`);

      const result = await downloadSetupFile(manifest.url, setupPath, (received, total, percent) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('update:progress', { received, total, percent });
        }
      });

      if (manifest.size && result.received < manifest.size) {
        fs.rmSync(setupPath, { force: true });
        throw new Error(`İndirme eksik tamamlandı (${(result.received / (1024 * 1024)).toFixed(1)} MB / ${(manifest.size / (1024 * 1024)).toFixed(1)} MB). Lütfen tekrar deneyin.`);
      }

      if (manifest.sha256) {
        if (result.sha256 !== String(manifest.sha256).toLowerCase().trim()) {
          fs.rmSync(setupPath, { force: true });
          throw new Error('SHA-256 doğrulaması başarısız (bozuk indirme).');
        }
      }

      // Sessiz kurulumu başlat ve uygulamayı kapat (kurulum dosyaları değiştirebilsin).
      const child = spawn(setupPath, ['/S'], { detached: true, stdio: 'ignore' });
      child.unref();
      setTimeout(() => app.quit(), 600);
      return { success: true, version: manifest.version };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });
}

module.exports = { setupUpdaterIPC };
