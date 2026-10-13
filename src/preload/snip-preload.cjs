/**
 * Vuno Vision - Preload script for Snipping Overlay Window
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronSnip', {
  getInitData: () => {
    return ipcRenderer.invoke('snip:getInitData');
  },
  onInit: (callback) => {
    ipcRenderer.once('snip:init', (_event, dataUrl) => {
      if (typeof callback === 'function') callback(dataUrl);
    });
  },
  complete: (result) => {
    ipcRenderer.send('snip:done', result);
  },
  copy: (result) => {
    ipcRenderer.send('snip:copy', result);
  },
  upload: (result) => {
    return ipcRenderer.invoke('snip:upload', result);
  },
  finishUpload: (url) => {
    ipcRenderer.send('snip:finishUpload', url);
  },
  openExternal: (url) => {
    ipcRenderer.send('snip:openExternal', url);
  },
  pin: (result) => {
    ipcRenderer.send('snip:pin', result);
  },
  recordMode: (bounds) => {
    ipcRenderer.send('snip:recordMode', bounds);
  },
  previewMode: () => {
    ipcRenderer.send('snip:previewMode');
  },
  saveVideo: (params) => {
    return ipcRenderer.invoke('snip:saveVideo', params);
  },
  saveImageAs: (params) => {
    return ipcRenderer.invoke('snip:saveImageAs', params);
  },
  quickSave: (params) => {
    return ipcRenderer.invoke('snip:quickSave', params);
  },
  completeSave: (filePath) => {
    ipcRenderer.send('snip:completeSave', filePath);
  },
  showItemInFolder: (filePath) => {
    return ipcRenderer.invoke('snip:showItemInFolder', filePath);
  },
  getDefaultFolder: () => {
    return ipcRenderer.invoke('snip:getDefaultFolder');
  },
  copyText: (text) => {
    ipcRenderer.send('snip:copyText', text);
  },
  extractText: (dataUrl) => {
    return ipcRenderer.invoke('snip:extractText', dataUrl);
  },
  saveGif: (params) => {
    return ipcRenderer.invoke('snip:saveGif', params);
  },
  cancel: () => {
    ipcRenderer.send('snip:cancel');
  }
});
