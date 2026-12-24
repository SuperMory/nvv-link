const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('remoteHostBarAPI', {
  onState: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('remote-host-bar:state', handler)
    return () => ipcRenderer.removeListener('remote-host-bar:state', handler)
  },
  toggleControl: () => ipcRenderer.send('remote-host-bar:toggle-control'),
  togglePin: () => ipcRenderer.send('remote-host-bar:toggle-pin'),
  reportSize: (width, height) => ipcRenderer.send('remote-host-bar:resize', { width, height }),
  stopSession: () => ipcRenderer.send('remote-host-bar:stop')
})
