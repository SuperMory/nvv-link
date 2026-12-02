const { contextBridge, ipcRenderer, webUtils } = require('electron')

function toPlain(val) {
  if (val === null || val === undefined || typeof val !== 'object') return val
  try {
    return JSON.parse(JSON.stringify(val))
  } catch {
    return val
  }
}

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  arch: process.arch,
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  quit: () => ipcRenderer.send('window:quit'),
  shakeWindow: () => ipcRenderer.send('window:shake'),
  triggerScreenCrack: (text) => ipcRenderer.send('window:screen-crack', String(text || '')),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  expandWindow: (deltaWidth) => ipcRenderer.send('window:expand-right', Number(deltaWidth) || 0),
  onMaximizedChange: (cb) => {
    const handler = (_event, val) => cb(val)
    ipcRenderer.on('window:maximized-change', handler)
    return () => ipcRenderer.removeListener('window:maximized-change', handler)
  },
  setUnreadCount: (payload) => ipcRenderer.send('tray:set-unread', toPlain(payload)),
  showNotification: (payload) => ipcRenderer.send('notify:show', toPlain(payload)),
  onOpenSession: (cb) => {
    const handler = (_event, sessionId) => cb(sessionId)
    ipcRenderer.on('notify:open-session', handler)
    return () => ipcRenderer.removeListener('notify:open-session', handler)
  },
  // Desktop config, hotkeys, screenshot, file reveal
  getDesktopConfig: () => ipcRenderer.invoke('desktop:get-config'),
  saveDesktopConfig: (cfg) => ipcRenderer.invoke('desktop:save-config', toPlain(cfg)),
  getDesktopInfo: () => ipcRenderer.invoke('desktop:get-info'),
  selectSaveDir: () => ipcRenderer.invoke('desktop:select-save-dir'),
  captureScreen: (opts) => ipcRenderer.invoke('desktop:capture-screen', toPlain(opts)),
  onScreenshotCaptured: (cb) => {
    const handler = (_event, dataUrl) => cb(dataUrl)
    ipcRenderer.on('screenshot:captured', handler)
    return () => ipcRenderer.removeListener('screenshot:captured', handler)
  },
  openPathInFolder: (p) => ipcRenderer.invoke('shell:open-path', p),
  getFilePath: (file) => {
    try {
      return webUtils.getPathForFile(file) || file?.path || ''
    } catch {
      return file?.path || ''
    }
  },
  // Serverless LAN P2P discovery & messaging
  openImageWindow: (url) => ipcRenderer.invoke('window:open-image', url),
  getLanPeers: () => ipcRenderer.invoke('lan:get-peers'),
  refreshLanPeers: () => ipcRenderer.invoke('lan:refresh-peers'),
  getLanStatus: () => ipcRenderer.invoke('lan:get-status'),
  updateLanUser: (user) => ipcRenderer.invoke('lan:update-user', toPlain(user)),
  sendLanEvent: (targetUserIds, eventPayload) =>
    ipcRenderer.invoke('lan:send-event', {
      targetUserIds: toPlain(targetUserIds),
      eventPayload: toPlain(eventPayload)
    }),
  registerGroupFile: (payload) => ipcRenderer.invoke('lan:register-group-file', toPlain(payload)),
  unregisterGroupFile: (fileId) => ipcRenderer.invoke('lan:unregister-group-file', String(fileId || '')),
  downloadGroupFile: (payload) => ipcRenderer.invoke('lan:download-group-file', toPlain(payload)),
  onLanPeersUpdate: (cb) => {
    const handler = (_event, peers) => cb(peers)
    ipcRenderer.on('lan:peers-update', handler)
    return () => ipcRenderer.removeListener('lan:peers-update', handler)
  },
  onLanIncomingEvent: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('lan:incoming-event', handler)
    return () => ipcRenderer.removeListener('lan:incoming-event', handler)
  },
  // Optional embedded server
  checkCompatPort: (port) => ipcRenderer.invoke('compat:check-port', Number(port) || 2425),
  forceRecoverCompatPort: (port) => ipcRenderer.invoke('compat:force-recover', Number(port) || 2425),
  onCompatPortConflict: (cb) => {
    const handler = (_event, info) => cb(info)
    ipcRenderer.on('compat:port-conflict', handler)
    return () => ipcRenderer.removeListener('compat:port-conflict', handler)
  },
  getServerStatus: () => ipcRenderer.invoke('server:get-status'),
  startEmbeddedServer: (port) => ipcRenderer.invoke('server:start', { port }),
  stopEmbeddedServer: () => ipcRenderer.invoke('server:stop')
})
