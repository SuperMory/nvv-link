const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('imgWinAPI', {
  onInitImage: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('image-window:init', handler)
    return () => ipcRenderer.removeListener('image-window:init', handler)
  },
  copyImage: (item) => ipcRenderer.invoke('image-preview:copy', item),
  saveAs: (item) => ipcRenderer.invoke('image-preview:save-as', item),
  openFolder: (item) => ipcRenderer.invoke('image-preview:open-folder', item),
  forwardImage: (item) => ipcRenderer.send('image-preview:forward', item),
  addSticker: (item) => ipcRenderer.send('image-preview:add-sticker', item),
  showContextMenu: (item) => ipcRenderer.invoke('image-preview:context-menu', item)
})
