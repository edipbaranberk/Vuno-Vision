/**
 * Vuno Vision - Güncelleme modülü.
 * Sunucudaki version.json manifestini okur, sürüm karşılaştırır, kurulum
 * paketini indirir (SHA-256 doğrulamalı) ve sessizce kurup uygulamayı yeniden başlatır.
 */
const { app, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { spawn } = require('child_process');

// Yayınlanan sürüm manifesti (publish/publish.ps1 ile aynı adres).
const UPDATE_MANIFEST_URL = 'https://pub-2579a8d7f18148d39d5d10db5046ddfe.r2.dev/vuno-vision/version.json';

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
  const res = await fetch(UPDATE_MANIFEST_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Sunucuya ulaşılamadı (HTTP ${res.status})`);
  return await res.json();
}

function computeSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    fs.createReadStream(filePath)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolve(hash.digest('hex')))
      .on('error', reject);
  });
}

function setupUpdaterIPC(getWindow) {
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
      const res = await fetch(manifest.url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`İndirme başarısız (HTTP ${res.status})`);

      const total = Number(res.headers.get('content-length')) || manifest.size || 0;
      let received = 0;
      const source = Readable.fromWeb(res.body);
      source.on('data', (chunk) => {
        received += chunk.length;
        if (win && !win.isDestroyed()) {
          win.webContents.send('update:progress', {
            received,
            total,
            percent: total ? Math.round((received / total) * 100) : 0,
          });
        }
      });
      await pipeline(source, fs.createWriteStream(setupPath));

      if (manifest.sha256) {
        const hash = await computeSha256(setupPath);
        if (hash.toLowerCase() !== String(manifest.sha256).toLowerCase()) {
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
