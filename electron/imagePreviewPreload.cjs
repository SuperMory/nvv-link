const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('imgWinAPI', {
  onInitImage: (cb) => {
    const handler = (_event, url) => cb(url)
    ipcRenderer.on('image-window:init', handler)
    return () => ipcRenderer.removeListener('image-window:init', handler)
  }
})
