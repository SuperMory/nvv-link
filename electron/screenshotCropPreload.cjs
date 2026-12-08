const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('cropAPI', {
  onInitImage: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('crop:init-image', handler)
    return () => ipcRenderer.removeListener('crop:init-image', handler)
  },
  signalReady: () => ipcRenderer.send('screenshot:crop-ready'),
  confirmCrop: (dataUrl) => ipcRenderer.send('screenshot:crop-confirm', dataUrl),
  copyCrop: (dataUrl) => ipcRenderer.send('screenshot:crop-copy', dataUrl),
  saveCrop: (dataUrl) => ipcRenderer.invoke('screenshot:crop-save', dataUrl),
  pinCrop: (payload) => ipcRenderer.send('screenshot:crop-pin', payload),
  copyText: (text) => ipcRenderer.send('screenshot:copy-text', text),
  cancelCrop: () => ipcRenderer.send('screenshot:crop-cancel')
})
