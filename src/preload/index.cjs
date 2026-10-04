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

  // System Diagnostics
  getSystemInfo: () => ipcRenderer.invoke('system:getInfo'),
});
