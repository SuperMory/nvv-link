const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pinAPI', {
  onInitPin: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('pin:init', handler)
    return () => ipcRenderer.removeListener('pin:init', handler)
  },
  setBounds: (bounds) => ipcRenderer.send('pin:set-bounds', bounds),
  copyImage: (dataUrl) => ipcRenderer.send('pin:copy-image', dataUrl),
  setOpacity: (opacity) => ipcRenderer.send('pin:set-opacity', opacity),
  showContextMenu: (state) => ipcRenderer.invoke('pin:context-menu', state),
  closePin: () => ipcRenderer.send('pin:close')
})
