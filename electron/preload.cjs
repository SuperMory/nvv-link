const { contextBridge, ipcRenderer, webUtils } = require('electron')

function toPlain(val) {
  if (val === null || val === undefined || typeof val !== 'object') return val
  if (Array.isArray(val)) return val.map((item) => toPlain(item))
  if (val instanceof Date) return val.toISOString()
  if (ArrayBuffer.isView(val) || val instanceof ArrayBuffer) return val
  const out = {}
  for (const key of Object.keys(val)) {
    const v = val[key]
    if (v !== undefined && typeof v !== 'function') {
      out[key] = toPlain(v)
    }
  }
  return out
}

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  arch: process.arch,
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  quit: () => ipcRenderer.send('window:quit'),
  shakeWindow: (sessionId = '') => ipcRenderer.send('window:shake', sessionId ? String(sessionId) : ''),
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
  onTrayIgnoreAll: (cb) => {
    const handler = () => cb()
    ipcRenderer.on('tray:ignore-all', handler)
    return () => ipcRenderer.removeListener('tray:ignore-all', handler)
  },
  // Desktop config, hotkeys, screenshot, file reveal
  getDesktopConfig: () => ipcRenderer.invoke('desktop:get-config'),
  saveDesktopConfig: (cfg) => ipcRenderer.invoke('desktop:save-config', toPlain(cfg)),
  loadChatStore: () => ipcRenderer.invoke('desktop:load-chat-store'),
  loadChatStoreV2: () => ipcRenderer.invoke('desktop:load-chat-store-v2'),
  persistChatDelta: (delta) => ipcRenderer.invoke('desktop:persist-chat-delta', toPlain(delta)),
  loadSessionMessages: (payload) => ipcRenderer.invoke('desktop:load-session-messages', toPlain(payload)),
  externalizeMedia: (dataUrl) => ipcRenderer.invoke('desktop:externalize-media', String(dataUrl || '')),
  exportChatStore: () => ipcRenderer.invoke('desktop:export-chat-store'),
  saveChatStore: (snapshot) =>
    ipcRenderer.invoke('desktop:save-chat-store', typeof snapshot === 'string' ? snapshot : toPlain(snapshot)),
  getChatStoreStatus: () => ipcRenderer.invoke('desktop:get-chat-store-status'),
  readClipboardFiles: () => ipcRenderer.invoke('clipboard:read-file-paths'),
  writeClipboardFile: (filePath) => ipcRenderer.invoke('clipboard:write-file-path', String(filePath || '')),
  writeClipboardImage: (payload) => ipcRenderer.invoke('clipboard:write-image', toPlain(payload)),
  getDesktopInfo: () => ipcRenderer.invoke('desktop:get-info'),
  selectSaveDir: () => ipcRenderer.invoke('desktop:select-save-dir'),
  selectChatStoreDir: () => ipcRenderer.invoke('desktop:select-chat-store-dir'),
  selectFolderForSend: () => ipcRenderer.invoke('desktop:select-folder'),
  inspectPathsForSend: (paths) => ipcRenderer.invoke('desktop:inspect-paths', toPlain(paths)),
  saveFileAs: (payload) => ipcRenderer.invoke('desktop:save-file-as', toPlain(payload)),
  captureScreen: (opts) => ipcRenderer.invoke('desktop:capture-screen', toPlain(opts)),
  onScreenshotCaptured: (cb) => {
    const handler = (_event, dataUrl) => cb(dataUrl)
    ipcRenderer.on('screenshot:captured', handler)
    return () => ipcRenderer.removeListener('screenshot:captured', handler)
  },
  openPathInFolder: (p) => ipcRenderer.invoke('shell:open-path', p),
  openFileDirect: (p) => ipcRenderer.invoke('shell:open-file', p),
  listChatFiles: () => ipcRenderer.invoke('desktop:list-chat-files'),
  getFilePath: (file) => {
    try {
      return webUtils.getPathForFile(file) || file?.path || ''
    } catch {
      return file?.path || ''
    }
  },
  // Serverless LAN P2P discovery & messaging
  openImageWindow: (payload) => ipcRenderer.invoke('window:open-image', toPlain(payload)),
  onImagePreviewAction: (cb) => {
    const handler = (_event, action) => cb(action)
    ipcRenderer.on('image-preview:action', handler)
    return () => ipcRenderer.removeListener('image-preview:action', handler)
  },
  openSupportWindow: (tab = 'sponsor') => ipcRenderer.invoke('window:open-support', String(tab || 'sponsor')),
  closeSupportWindow: () => ipcRenderer.invoke('window:close-support'),
  onSupportTabSwitch: (cb) => {
    const handler = (_event, tab) => cb(tab)
    ipcRenderer.on('support:switch-tab', handler)
    return () => ipcRenderer.removeListener('support:switch-tab', handler)
  },
  openChatFilesWindow: () => ipcRenderer.invoke('window:open-chat-files'),
  listPlugins: () => ipcRenderer.invoke('tools:list-plugins'),
  openPluginsDir: () => ipcRenderer.invoke('tools:open-plugins-dir'),
  importPlugin: () => ipcRenderer.invoke('tools:import-plugin'),
  getRemoteScreenSources: () => ipcRenderer.invoke('remote:get-sources'),
  startRemoteControl: () => ipcRenderer.invoke('remote:start-control'),
  stopRemoteControl: () => ipcRenderer.invoke('remote:stop-control'),
  injectRemoteInput: (evt) => ipcRenderer.send('remote:inject-input', toPlain(evt)),
  showRemoteHostBar: (payload) => ipcRenderer.send('remote:show-host-bar', toPlain(payload)),
  updateRemoteHostBar: (payload) => ipcRenderer.send('remote:update-host-bar', toPlain(payload)),
  hideRemoteHostBar: () => ipcRenderer.send('remote:hide-host-bar'),
  onRemoteHostBarAction: (cb) => {
    const handler = (_event, action) => cb(action)
    ipcRenderer.on('remote-host-bar:action', handler)
    return () => ipcRenderer.removeListener('remote-host-bar:action', handler)
  },
  closeChatFilesWindow: () => ipcRenderer.invoke('window:close-chat-files'),
  minimizeChatFilesWindow: () => ipcRenderer.invoke('window:minimize-chat-files'),
  toggleMaxChatFilesWindow: () => ipcRenderer.invoke('window:toggle-max-chat-files'),
  openUpdateWindow: (payload) => ipcRenderer.invoke('window:open-update', toPlain(payload)),
  closeUpdateWindow: () => ipcRenderer.invoke('window:close-update'),
  openWhatsNewWindow: (version) => ipcRenderer.invoke('window:open-whats-new', String(version || '')),
  closeWhatsNewWindow: () => ipcRenderer.invoke('window:close-whats-new'),
  markWhatsNewSeen: (version) => ipcRenderer.invoke('whats-new:mark-seen', String(version || '')),
  getLogSummary: () => ipcRenderer.invoke('logs:get-summary'),
  exportLogs: (payload) => ipcRenderer.invoke('logs:export', toPlain(payload)),
  openLogsDir: () => ipcRenderer.invoke('logs:open-dir'),
  getUpdateInitInfo: () => ipcRenderer.invoke('update:get-init-info'),
  onUpdateInfo: (cb) => {
    const handler = (_event, info) => cb(info)
    ipcRenderer.on('update:info', handler)
    return () => ipcRenderer.removeListener('update:info', handler)
  },
  openSettingsWindow: (payload) => ipcRenderer.invoke('window:open-settings', toPlain(payload)),
  openChatPopoutWindow: (payload) => ipcRenderer.invoke('chat-popout:open', toPlain(payload)),
  getChatPopoutInitState: (sessionId) => ipcRenderer.invoke('chat-popout:get-init-state', String(sessionId || '')),
  syncChatPopoutState: (payload) => ipcRenderer.invoke('chat-popout:sync-state', toPlain(payload)),
  dispatchChatPopoutAction: (action) => ipcRenderer.invoke('chat-popout:dispatch-action', toPlain(action)),
  onChatPopoutStateUpdated: (cb) => {
    const handler = (_event, patch) => cb(patch)
    ipcRenderer.on('chat-popout:state-updated', handler)
    return () => ipcRenderer.removeListener('chat-popout:state-updated', handler)
  },
  onChatPopoutAction: (cb) => {
    const handler = (_event, action) => cb(action)
    ipcRenderer.on('chat-popout:action', handler)
    return () => ipcRenderer.removeListener('chat-popout:action', handler)
  },
  onChatPopoutClosed: (cb) => {
    const handler = (_event, sessionId) => cb(sessionId)
    ipcRenderer.on('chat-popout:closed', handler)
    return () => ipcRenderer.removeListener('chat-popout:closed', handler)
  },
  onChatPopoutFocusChange: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('chat-popout:focus-change', handler)
    return () => ipcRenderer.removeListener('chat-popout:focus-change', handler)
  },
  closeSettingsWindow: () => ipcRenderer.invoke('window:close-settings'),
  getSettingsInitState: () => ipcRenderer.invoke('settings:get-init-state'),
  dispatchSettingsAction: (action) => ipcRenderer.invoke('settings:dispatch-action', toPlain(action)),
  onSettingsAction: (cb) => {
    const handler = (_event, action) => cb(action)
    ipcRenderer.on('settings:sync-action', handler)
    return () => ipcRenderer.removeListener('settings:sync-action', handler)
  },
  onSettingsTabSwitch: (cb) => {
    const handler = (_event, payload) => cb(payload)
    ipcRenderer.on('settings:switch-tab', handler)
    return () => ipcRenderer.removeListener('settings:switch-tab', handler)
  },
  getLanPeers: () => ipcRenderer.invoke('lan:get-peers'),
  seedLanPeerIps: (ips) => ipcRenderer.invoke('lan:seed-peer-ips', toPlain(ips)),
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
  downloadPendingFile: (payload) => ipcRenderer.invoke('lan:download-pending-file', toPlain(payload)),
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
  checkCompatFirewall: (targetIp) => ipcRenderer.invoke('compat:check-firewall', { targetIp: String(targetIp || '') }),
  forceRecoverCompatPort: (port) => ipcRenderer.invoke('compat:force-recover', Number(port) || 2425),
  onCompatPortConflict: (cb) => {
    const handler = (_event, info) => cb(info)
    ipcRenderer.on('compat:port-conflict', handler)
    return () => ipcRenderer.removeListener('compat:port-conflict', handler)
  },
  getServerStatus: () => ipcRenderer.invoke('server:get-status'),
  startEmbeddedServer: (port) => ipcRenderer.invoke('server:start', { port }),
  stopEmbeddedServer: () => ipcRenderer.invoke('server:stop'),
  checkAppUpdate: (force = false) => ipcRenderer.invoke('app:check-update', { force: Boolean(force) })
})
