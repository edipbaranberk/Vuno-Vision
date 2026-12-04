const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('vunoAPI', {
  // Window Controls
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  onWindowStateChange: (callback) => {
    if (typeof callback === 'function') {
      ipcRenderer.on('window:stateChange', (_event, isMaximized) => callback(isMaximized));
    }
  },

  // File Operations (Strictly sanitized and minimal)
  openFile: (targetPath) => ipcRenderer.invoke('file:open', targetPath),
  showOpenDialog: () => ipcRenderer.invoke('file:showOpenDialog'),
  getPathForFile: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file);
      }
    } catch (_) {}
    return file ? (file.path || '') : '';
  },
  getInitialState: () => ipcRenderer.invoke('file:getInitialState'),
  navigate: (direction) => ipcRenderer.invoke('file:navigate', direction), // 'next' | 'prev' | number
  syncGallery: () => ipcRenderer.invoke('file:syncGallery'),
  onFileOpened: (callback) => {
    if (typeof callback === 'function') {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on('file:opened', listener);
      return () => ipcRenderer.removeListener('file:opened', listener);
    }
  },
  onError: (callback) => {
    if (typeof callback === 'function') {
      const listener = (_event, err) => callback(err);
      ipcRenderer.on('file:error', listener);
      return () => ipcRenderer.removeListener('file:error', listener);
    }
  },

  refreshDirectory: () => ipcRenderer.invoke('file:refresh'),

  // Export & Save As Operations
  showSaveDialog: (options) => ipcRenderer.invoke('export:showSaveDialog', options),
  saveExportedFile: (params) => ipcRenderer.invoke('export:saveFile', params),
  showItemInFolder: (targetPath) => ipcRenderer.invoke('export:showInFolder', targetPath),

  // Update Operations
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  downloadAndInstallUpdate: () => ipcRenderer.invoke('update:downloadAndInstall'),
  onUpdateProgress: (callback) => {
    if (typeof callback === 'function') {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on('update:progress', listener);
      return () => ipcRenderer.removeListener('update:progress', listener);
    }
  },

  // Optional AI Pack Operations
  getAiPackStatus: (opts) => ipcRenderer.invoke('ai-pack:status', opts),
  downloadAiPack: () => ipcRenderer.invoke('ai-pack:download'),
  removeAiPack: () => ipcRenderer.invoke('ai-pack:remove'),
  readAiPackFile: (fileName) => ipcRenderer.invoke('ai-pack:readFile', fileName),
  onAiPackProgress: (callback) => {
    if (typeof callback === 'function') {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on('ai-pack:progress', listener);
      return () => ipcRenderer.removeListener('ai-pack:progress', listener);
    }
  },
  selectExportFolder: (defaultPath) => ipcRenderer.invoke('batch:selectFolder', defaultPath),
  selectBatchFiles: () => ipcRenderer.invoke('batch:selectFiles'),
  copyFilesToFolder: (filePaths, destDir) => ipcRenderer.invoke('file:copyToFolder', filePaths, destDir),
  getDefaultSnipFolder: () => ipcRenderer.invoke('system:getDefaultSnipFolder'),
  openFolderInExplorer: (dirPath) => ipcRenderer.invoke('folder:openInExplorer', dirPath),

  // Smart Gallery Operations (Safe & Local Only)
  scanDirectoryFiles: (dirPath) => ipcRenderer.invoke('smartGallery:scanDirectoryFiles', dirPath),
  findExactDuplicates: (files) => ipcRenderer.invoke('smartGallery:findExactDuplicates', files),
  computeSha256: (filePath) => ipcRenderer.invoke('smartGallery:computeSha256', filePath),
  trashFile: (targetPath) => ipcRenderer.invoke('smartGallery:trashFile', targetPath),

  // Live Text / OCR Operations
  recognizeText: (params) => ipcRenderer.invoke('ocr:recognize', params),

  // System Diagnostics & External Links
  getSystemInfo: () => ipcRenderer.invoke('system:getInfo'),
  openExternal: (url) => ipcRenderer.invoke('system:openExternal', url),

  // Windows Integration, Screen Snipping, Clipboard, and Live Photos
  captureScreen: () => ipcRenderer.invoke('screen:capture'),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  writeClipboard: (dataUrl) => ipcRenderer.invoke('clipboard:write', dataUrl),
  registerContextMenu: () => ipcRenderer.invoke('win:registerContextMenu'),
  unregisterContextMenu: () => ipcRenderer.invoke('win:unregisterContextMenu'),
  isContextMenuRegistered: () => ipcRenderer.invoke('win:isContextMenuRegistered'),
  registerDefaultViewer: () => ipcRenderer.invoke('win:registerDefaultViewer'),
  getStartup: () => ipcRenderer.invoke('win:getStartup'),
  setStartup: (enabled) => ipcRenderer.invoke('win:setStartup', enabled),
  checkLivePhoto: (imagePath) => ipcRenderer.invoke('livePhoto:check', imagePath),
  uploadImage: (dataUrl, filename) => ipcRenderer.invoke('image:upload', dataUrl, filename),
  pinImage: (data) => ipcRenderer.invoke('pin:create', data),
  onSnipReceived: (callback) => {
    if (typeof callback === 'function') {
      const listener = (_event, result) => callback(result);
      ipcRenderer.on('snip:received', listener);
      return () => ipcRenderer.removeListener('snip:received', listener);
    }
  },
  onSnipCopied: (callback) => {
    if (typeof callback === 'function') {
      const listener = () => callback();
      ipcRenderer.on('snip:copied', listener);
      return () => ipcRenderer.removeListener('snip:copied', listener);
    }
  },
  onSnipUploaded: (callback) => {
    if (typeof callback === 'function') {
      const listener = (_event, url) => callback(url);
      ipcRenderer.on('snip:uploaded', listener);
      return () => ipcRenderer.removeListener('snip:uploaded', listener);
    }
  },
});
