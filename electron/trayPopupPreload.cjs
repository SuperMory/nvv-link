const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('trayPopupAPI', {
  onData: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('tray-popup:data', handler)
    return () => ipcRenderer.removeListener('tray-popup:data', handler)
  },
  openSession: (sessionId) => ipcRenderer.send('tray-popup:open-session', String(sessionId || '')),
  ignoreAll: () => ipcRenderer.send('tray-popup:ignore-all'),
  closePopup: () => ipcRenderer.send('tray-popup:close')
})
