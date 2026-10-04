/**
 * Vuno Vision - Preload script for Floating Pin Window
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pinApi', {
  onInit: (callback) => {
    ipcRenderer.once('pin:init', (_event, data) => {
      if (typeof callback === 'function') callback(data);
    });
  },
  close: () => {
    ipcRenderer.send('pin:close');
  },
  setOpacity: (opacity) => {
    ipcRenderer.send('pin:setOpacity', opacity);
  },
  setClickThrough: (ignore) => {
    ipcRenderer.send('pin:setClickThrough', ignore);
  },
  openInVision: (filePath) => {
    ipcRenderer.send('pin:openInVision', filePath);
  }
});
