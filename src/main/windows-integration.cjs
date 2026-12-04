/**
 * Vuno Vision - Windows 11/12 Deep System Integration Backend
 * Handles:
 * 1. Screen Snipping & Capture (desktopCapturer / native screen copy)
 * 2. Clipboard Monitor & Read/Write (Ctrl+V paste, Ctrl+C copy)
 * 3. Windows Explorer Right-Click Context Menu ("Vuno Vision ile Aç" in HKCU)
 * 4. Default Image Viewer Registration & Windows Settings Launch
 * 5. Apple Live Photos Companion Video Detection (.MOV / .MP4)
 */

const { clipboard, nativeImage, desktopCapturer, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

/**
 * Execute reg.exe safely without throwing unhandled exceptions
 * @param {string[]} args 
 * @returns {Promise<{ success: boolean, stdout: string, stderr: string }>}
 */
function runReg(args) {
  return new Promise((resolve) => {
    execFile('reg.exe', args, { windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        resolve({ success: false, stdout: stdout || '', stderr: stderr || err.message });
      } else {
        resolve({ success: true, stdout: stdout || '', stderr: '' });
      }
    });
  });
}

/**
 * Capture primary screen snapshot for the Snipping Tool
 * @param {import('electron').BrowserWindow} mainWindow 
 * @returns {Promise<{ success: boolean, dataUrl?: string, width?: number, height?: number, error?: string }>}
 */
async function captureScreen(mainWindow) {
  try {
    const wasVisible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();

    // Temporarily hide or minimize the window so it is not in the screenshot
    if (wasVisible) {
      mainWindow.hide();
      await new Promise(r => setTimeout(r, 120));
    }

    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.bounds;
    const scaleFactor = primaryDisplay.scaleFactor || 1;
    const captureWidth = Math.round(width * scaleFactor);
    const captureHeight = Math.round(height * scaleFactor);

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: captureWidth, height: captureHeight }
    });

    if (wasVisible && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }

    if (!sources || sources.length === 0) {
      return { success: false, error: 'Ekran kaynağı yakalanamadı.' };
    }

    // Use primary screen thumbnail
    const primarySource = sources[0];
    const image = primarySource.thumbnail;
    const dataUrl = image.toDataURL();
    const actualSize = image.getSize();

    return {
      success: true,
      dataUrl,
      width: actualSize.width,
      height: actualSize.height,
    };
  } catch (err) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
    return { success: false, error: err.message };
  }
}

/**
 * Read image from clipboard
 * @returns {{ hasImage: boolean, dataUrl?: string, width?: number, height?: number }}
 */
function readClipboardImage() {
  try {
    // 1. Raw image from web browser, snip tools, image editors (CF_DIB)
    const img = clipboard.readImage();
    if (img && !img.isEmpty()) {
      const size = img.getSize();
      return {
        hasImage: true,
        dataUrl: img.toDataURL(),
        width: size.width,
        height: size.height,
      };
    }

    // 2. Copied file from Windows Explorer or Desktop (FileNameW / CF_HDROP)
    const allowedExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.bmp', '.gif', '.avif', '.svg', '.ico', '.tiff', '.tif', '.mp4', '.webm', '.mov']);
    let filePath = null;

    try {
      const fnw = clipboard.readBuffer('FileNameW');
      if (fnw && fnw.length > 0) {
        filePath = fnw.toString('utf16le').replace(/\0.*$/, '').trim();
      }
    } catch (_) {}

    if (!filePath) {
      try {
        const uriList = clipboard.read('text/uri-list');
        if (uriList) {
          const firstLine = uriList.split(/\r?\n/)[0].trim();
          if (firstLine.startsWith('file:///')) {
            filePath = decodeURIComponent(firstLine.replace('file:///', ''));
          }
        }
      } catch (_) {}
    }

    if (!filePath) {
      try {
        const txt = clipboard.readText().trim();
        if (txt && (txt.includes(':\\') || txt.includes(':/')) && fs.existsSync(txt)) {
          filePath = txt;
        }
      } catch (_) {}
    }

    if (filePath && fs.existsSync(filePath)) {
      const ext = path.extname(filePath).toLowerCase();
      if (allowedExts.has(ext)) {
        return {
          hasImage: true,
          isFilePath: true,
          filePath,
        };
      }
    }

    return { hasImage: false };
  } catch (err) {
    return { hasImage: false, error: err.message };
  }
}

/**
 * Write image to clipboard
 * @param {string} dataUrl 
 * @returns {{ success: boolean, error?: string }}
 */
function writeClipboardImage(dataUrl) {
  try {
    if (!dataUrl) return { success: false, error: 'Görsel verisi boş' };
    const img = nativeImage.createFromDataURL(dataUrl);
    if (img.isEmpty()) return { success: false, error: 'Görsel oluşturulamadı' };
    clipboard.writeImage(img);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Resolve or copy clean high-res Vuno Vision icon to AppData\\Local\\VunoVision\\icon.ico
 * @returns {string|null}
 */
function getAppIconPath() {
  const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || 'C:\\Users\\edipbaranberk', 'AppData\\Local');
  const targetDir = path.join(localAppData, 'VunoVision');
  const targetIcon = path.join(targetDir, 'icon.ico');
  try {
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const sourceCandidates = [
      path.join(__dirname, '../../build/icon.ico'),
      path.join(__dirname, '../renderer/assets/logo.ico'),
      path.join(process.resourcesPath || '', 'build/icon.ico'),
      path.join(process.resourcesPath || '', 'icon.ico')
    ];
    for (const src of sourceCandidates) {
      if (fs.existsSync(src)) {
        try {
          fs.copyFileSync(src, targetIcon);
          break;
        } catch (_) {}
      }
    }
  } catch (_) {}
  return fs.existsSync(targetIcon) ? targetIcon : null;
}

/**
 * Register Windows Explorer Right-Click Context Menu ("Vuno Vision ile Aç")
 * Stores in HKCU\\Software\\Classes\\* and Directory
 * @param {string} exePath 
 */
async function registerContextMenu(exePath) {
  if (process.platform !== 'win32') return { success: false, error: 'Yalnızca Windows desteklenir.' };

  let targetExe = exePath || process.execPath;
  if (targetExe.toLowerCase().includes('electron.exe')) {
    const candidate = path.join(__dirname, '../../release/win-unpacked/Vuno Vision.exe');
    if (fs.existsSync(candidate)) {
      targetExe = candidate;
    }
  }
  const quoteExe = `"${targetExe}"`;
  const iconPath = getAppIconPath();
  const iconRef = iconPath || targetExe;

  // 1. Files: HKCU\Software\Classes\*\shell\VunoVision
  const fileKey = 'HKCU\\Software\\Classes\\*\\shell\\VunoVision';
  await runReg(['add', fileKey, '/ve', '/d', 'Vuno Vision ile Aç', '/f']);
  await runReg(['add', fileKey, '/v', 'Icon', '/d', iconRef, '/f']);
  await runReg(['add', `${fileKey}\\command`, '/ve', '/d', `${quoteExe} "%1"`, '/f']);

  // 2. Directories: HKCU\Software\Classes\Directory\shell\VunoVision
  const dirKey = 'HKCU\\Software\\Classes\\Directory\\shell\\VunoVision';
  await runReg(['add', dirKey, '/ve', '/d', 'Vuno Vision ile Aç', '/f']);
  await runReg(['add', dirKey, '/v', 'Icon', '/d', iconRef, '/f']);
  await runReg(['add', `${dirKey}\\command`, '/ve', '/d', `${quoteExe} "%1"`, '/f']);

  return { success: true, message: 'Windows sağ tık menüsüne başarıyla eklendi.' };
}

/**
 * Remove Windows Explorer Right-Click Context Menu
 */
async function unregisterContextMenu() {
  if (process.platform !== 'win32') return { success: false, error: 'Yalnızca Windows desteklenir.' };

  await runReg(['delete', 'HKCU\\Software\\Classes\\*\\shell\\VunoVision', '/f']);
  await runReg(['delete', 'HKCU\\Software\\Classes\\Directory\\shell\\VunoVision', '/f']);

  return { success: true, message: 'Windows sağ tık menüsünden kaldırıldı.' };
}

/**
 * Check if Right-Click Context Menu is registered
 */
async function isContextMenuRegistered() {
  if (process.platform !== 'win32') return false;
  const res = await runReg(['query', 'HKCU\\Software\\Classes\\*\\shell\\VunoVision']);
  return res.success;
}

/**
 * Parse the default REG_SZ value from `reg query <key> /ve` output.
 * @param {string} stdout
 * @returns {string|null}
 */
function parseRegDefaultValue(stdout) {
  if (!stdout) return null;
  const match = stdout.match(/REG_(?:EXPAND_)?SZ\s+(.+)/i);
  return match ? match[1].trim() : null;
}

/**
 * Write file-association, capabilities, and App Paths registry keys in HKCU
 * without launching Windows Settings.
 * @param {string} targetExe
 */
async function registerFileAssociationKeys(targetExe) {
  const exts = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.bmp', '.gif', '.avif', '.svg', '.ico', '.tiff', '.tif'];
  const progId = 'VunoVision.Image';
  const targetDir = path.dirname(targetExe);
  const quoteExe = `"${targetExe}"`;
  const iconPath = getAppIconPath();
  const iconRef = iconPath ? iconPath : `${targetExe},0`;

  // 1. RegisteredApplications (Windows Settings 'Varsayılan Uygulamalar' aramasında Vuno Vision'ı listeler)
  await runReg(['add', 'HKCU\\Software\\RegisteredApplications', '/v', 'Vuno Vision', '/t', 'REG_SZ', '/d', 'Software\\VunoVision\\Capabilities', '/f']);

  // 2. Capabilities (Uygulama adı, açıklaması ve desteklediği formatlar)
  const capKey = 'HKCU\\Software\\VunoVision\\Capabilities';
  await runReg(['add', capKey, '/v', 'ApplicationName', '/t', 'REG_SZ', '/d', 'Vuno Vision', '/f']);
  await runReg(['add', capKey, '/v', 'ApplicationDescription', '/t', 'REG_SZ', '/d', 'Vuno Vision Hızlı ve Akıllı Resim Görüntüleyici', '/f']);
  await runReg(['add', capKey, '/v', 'ApplicationIcon', '/t', 'REG_SZ', '/d', iconRef, '/f']);

  for (const ext of exts) {
    await runReg(['add', `${capKey}\\FileAssociations`, '/v', ext, '/t', 'REG_SZ', '/d', progId, '/f']);
  }

  // 3. Applications\\Vuno Vision.exe
  const appKey = 'HKCU\\Software\\Classes\\Applications\\Vuno Vision.exe';
  await runReg(['add', appKey, '/v', 'FriendlyAppName', '/t', 'REG_SZ', '/d', 'Vuno Vision', '/f']);
  await runReg(['add', `${appKey}\\DefaultIcon`, '/ve', '/t', 'REG_SZ', '/d', iconRef, '/f']);
  await runReg(['add', `${appKey}\\shell\\open\\command`, '/ve', '/t', 'REG_SZ', '/d', `${quoteExe} "%1"`, '/f']);
  for (const ext of exts) {
    await runReg(['add', `${appKey}\\SupportedTypes`, '/v', ext, '/t', 'REG_SZ', '/d', '', '/f']);
  }

  // 4. ProgID (VunoVision.Image)
  const progIdKey = `HKCU\\Software\\Classes\\${progId}`;
  await runReg(['add', progIdKey, '/ve', '/d', 'Vuno Vision Görsel Dosyası', '/f']);
  await runReg(['add', `${progIdKey}\\DefaultIcon`, '/ve', '/d', iconRef, '/f']);
  await runReg(['add', `${progIdKey}\\shell\\open\\command`, '/ve', '/d', `${quoteExe} "%1"`, '/f']);

  // 5. OpenWithProgids & OpenWithList
  for (const ext of exts) {
    await runReg(['add', `HKCU\\Software\\Classes\\${ext}\\OpenWithProgids`, '/v', progId, '/t', 'REG_NONE', '/d', '', '/f']);
    await runReg(['add', `HKCU\\Software\\Classes\\${ext}\\OpenWithList\\Vuno Vision.exe`, '/f']);
  }

  // 6. App Paths
  await runReg(['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Vuno Vision.exe', '/ve', '/t', 'REG_SZ', '/d', targetExe, '/f']);
  await runReg(['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Vuno Vision.exe', '/v', 'Path', '/t', 'REG_SZ', '/d', targetDir, '/f']);

  // 7. Clean up legacy duplicate Uninstall\VunoVision key (NSIS manages the real uninstall entry)
  await runReg(['delete', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VunoVision', '/f']);
}

/**
 * Register file associations in HKCU, register in Windows RegisteredApplications capabilities,
 * and open Windows Default Apps settings.
 * @param {string} [exePath] 
 */
async function registerDefaultViewer(exePath) {
  if (process.platform !== 'win32') return { success: false, error: 'Yalnızca Windows desteklenir.' };

  let targetExe = exePath || process.execPath;
  if (targetExe.toLowerCase().includes('electron.exe')) {
    const candidate = path.join(__dirname, '../../release/win-unpacked/Vuno Vision.exe');
    if (fs.existsSync(candidate)) {
      targetExe = candidate;
    }
  }

  await registerFileAssociationKeys(targetExe);

  // Launch Windows Default Apps Settings page
  execFile('cmd.exe', ['/c', 'start', 'ms-settings:defaultapps'], { windowsHide: true }, () => {});

  return { success: true, message: 'Windows kayıt defteri güncellendi. Vuno Vision varsayılan uygulamalara eklendi.' };
}

/**
 * On packaged app startup, refresh context menu and file-association registry paths
 * if they exist and point to a stale/different executable (e.g., after reinstall or moving folders).
 * @param {string} [exePath]
 */
async function syncWindowsIntegrationIfNeeded(exePath) {
  if (process.platform !== 'win32') return { updated: false };

  const targetExe = exePath || process.execPath;
  if (!targetExe || targetExe.toLowerCase().includes('electron.exe')) {
    return { updated: false };
  }

  const expectedCmd = `"${targetExe}" "%1"`.toLowerCase();
  let updated = false;

  const ctxRes = await runReg(['query', 'HKCU\\Software\\Classes\\*\\shell\\VunoVision\\command', '/ve']);
  if (ctxRes.success) {
    const currentCmd = (parseRegDefaultValue(ctxRes.stdout) || '').toLowerCase();
    if (currentCmd !== expectedCmd) {
      await registerContextMenu(targetExe);
      updated = true;
    }
  }

  const assocRes = await runReg(['query', 'HKCU\\Software\\Classes\\VunoVision.Image\\shell\\open\\command', '/ve']);
  if (assocRes.success) {
    const currentAssocCmd = (parseRegDefaultValue(assocRes.stdout) || '').toLowerCase();
    if (currentAssocCmd !== expectedCmd) {
      await registerFileAssociationKeys(targetExe);
      updated = true;
    }
  }

  return { updated };
}

/**
 * Detect Apple Live Photos companion video file (.mov, .mp4) with matching basename
 * @param {string} imagePath 
 * @returns {{ hasCompanion: boolean, videoPath?: string, videoExt?: string }}
 */
function checkLivePhotoCompanion(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') return { hasCompanion: false };

  try {
    const dir = path.dirname(imagePath);
    if (!fs.existsSync(dir)) return { hasCompanion: false };

    const parsed = path.parse(imagePath);
    const currentExt = parsed.ext.toLowerCase();
    const allowedVideoExts = new Set(['.mov', '.mp4']);
    if (allowedVideoExts.has(currentExt) || currentExt === '.webm') {
      return { hasCompanion: false };
    }

    const baseNameLower = parsed.name.toLowerCase(); // e.g. "img_4521"

    const entries = fs.readdirSync(dir);
    for (const file of entries) {
      const p = path.parse(file);
      if (p.name.toLowerCase() === baseNameLower && allowedVideoExts.has(p.ext.toLowerCase())) {
        const fullVideoPath = path.join(dir, file);
        const stat = fs.statSync(fullVideoPath);
        if (stat.isFile() && stat.size > 1024) {
          return {
            hasCompanion: true,
            videoPath: fullVideoPath,
            videoExt: p.ext.toLowerCase(),
            size: stat.size,
          };
        }
      }
    }
  } catch (err) {
    // Graceful fallback
  }

  return { hasCompanion: false };
}

module.exports = {
  captureScreen,
  readClipboardImage,
  writeClipboardImage,
  registerContextMenu,
  unregisterContextMenu,
  isContextMenuRegistered,
  registerDefaultViewer,
  syncWindowsIntegrationIfNeeded,
  checkLivePhotoCompanion,
};
