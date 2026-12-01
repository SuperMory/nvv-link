const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('cropAPI', {
  onInitImage: (cb) => {
    const handler = (_event, dataUrl) => cb(dataUrl)
    ipcRenderer.on('crop:init-image', handler)
    return () => ipcRenderer.removeListener('crop:init-image', handler)
  },
  confirmCrop: (dataUrl) => ipcRenderer.send('screenshot:crop-confirm', dataUrl),
  cancelCrop: () => ipcRenderer.send('screenshot:crop-cancel')
})
