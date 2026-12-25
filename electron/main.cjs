const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  Notification,
  nativeImage,
  globalShortcut,
  desktopCapturer,
  shell,
  screen,
  dialog,
  clipboard,
  protocol,
  net
} = require('electron')
const path = require('path')
const fs = require('fs')
const os = require('os')
const http = require('http')
const https = require('https')
const { pathToFileURL } = require('url')
const { execFile } = require('child_process')
const { startImServer, getLocalIPv4List } = require('../server/index.js')
const { LanP2pEngine, getNetworkInterfacesList, isIpInSubnets } = require('./lanP2p.cjs')
const { IpmsgCompatEngine } = require('./ipmsgCompat.cjs')
const chatStorageV2 = require('./chatStorageV2.cjs')
const { resolveSafeChildPath, sanitizeFilename } = require('./pathSecurity.cjs')
const remoteControl = require('./remoteControl.cjs')
const { appLogger, formatLocalDate } = require('./logger.cjs')

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'nvv-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true
    }
  }
])

const STARTUP_LOG_PATH = path.join(os.tmpdir(), 'nvv-link-startup.log')
function logStartup(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`
  try {
    fs.appendFileSync(STARTUP_LOG_PATH, line, 'utf8')
  } catch {
    // ignore
  }
  console.log(msg)
}

process.on('uncaughtException', (err) => {
  logStartup(`[Main] uncaughtException: ${err?.stack || err}`)
})
process.on('unhandledRejection', (err) => {
  logStartup(`[Main] unhandledRejection: ${err?.stack || err}`)
})

app.setName('nvv-link')

// UOS / Linux compatibility: avoid GPU/sandbox startup failures in restricted intranet kernels
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('no-sandbox')
  app.commandLine.appendSwitch('disable-dev-shm-usage')
  app.commandLine.appendSwitch('disable-gpu-sandbox')
  if (process.env.NVV_ENABLE_GPU !== '1') {
    app.disableHardwareAcceleration()
    app.commandLine.appendSwitch('disable-gpu')
  }
}

let mainWindow = null
let tray = null
let trayPopupWindow = null
let trayPopupWatchTimer = null
let trayPopupHideTimer = null
let remoteHostBarWindow = null
let remoteHostBarTimer = null
let remoteHostBarState = { peerName: '', allowControl: false, expanded: false, pinned: false }
let remoteHostBarCollapseAt = 0
let isQuitting = false
let flashTimer = null
let unreadTotal = 0
let unreadItems = []
let lastTraySignature = ''
let trayMenuCooldownUntil = 0
let embeddedServer = null
let lastServerError = ''

const lanP2p = new LanP2pEngine()
const ipmsgCompat = new IpmsgCompatEngine()
const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production'

const DEFAULT_DESKTOP_CONFIG = {
  minimizeToTray: true,
  enableNotifications: true,
  enableTrayFlash: true,
  enableWindowShake: true,
  enableNudgeAnimation: true,
  enableScreenCrackNudge: true,
  enableTypingIndicator: true,
  enableRemoteAssistReceive: true,
  autoStartServer: false,
  bindInterface: '0.0.0.0',
  serverPort: 3001,
  autoAcceptFiles: true,
  autoAcceptMaxMB: 50,
  blockDangerousAutoAccept: true,
  autoSaveDir: '',
  chatStoreDir: '',
  ipmsg2425Enabled: true,
  ipmsgPort: 2425,
  lockEnabled: false,
  lockPassword: '',
  showHotkey: 'Alt+W',
  screenshotHotkey: 'Alt+A',
  whitelistSubnets: ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'],
  navPanelItems: ['status', 'refresh', 'lock'],
  autoCheckUpdate: true,
  lastVersionCheckAt: 0,
  ignoredUpdateVersion: '',
  lastSeenWhatsNewVersion: '',
  lastUserProfile: null,
  autoDeleteInactiveFriends: false,
  autoDeleteInactiveDays: 30,
  language: 'zh-CN'
}

let desktopConfig = { ...DEFAULT_DESKTOP_CONFIG }

function getConfigFilePath() {
  return path.join(app.getPath('userData'), 'desktop-config.json')
}

function getDefaultChatStoreDir() {
  return path.join(app.getPath('documents'), 'NVV-Link')
}

function getChatStoreDir() {
  return desktopConfig.chatStoreDir || process.env.NVV_DATA_DIR || getDefaultChatStoreDir()
}

function getChatStoreScanDirs() {
  return [
    getChatStoreDir(),
    app.getPath('userData'),
    path.join(app.getPath('documents'), 'NVV-Link'),
    path.join(os.homedir(), 'Documents', 'NVV-Link'),
    path.join(os.homedir(), '文档', 'NVV-Link')
  ]
}

function getChatStoreFilePath() {
  return path.join(getChatStoreDir(), 'chat-store.json')
}

function isValidStoreSnapshot(obj) {
  if (!obj || typeof obj !== 'object') return false
  return Boolean(obj.profile || Array.isArray(obj.sessions) || obj.messagesBySession || Array.isArray(obj.contacts))
}

function hasStoreHistory(obj) {
  if (!obj || typeof obj !== 'object') return false
  const hasSessions = Array.isArray(obj.sessions) && obj.sessions.length > 0
  const hasMsgs = obj.messagesBySession && Object.keys(obj.messagesBySession).length > 0
  return hasSessions || hasMsgs
}

function loadChatStoreSync() {
  const dirs = [
    getChatStoreDir(),
    app.getPath('userData'),
    path.join(app.getPath('documents'), 'NVV-Link'),
    path.join(os.homedir(), 'Documents', 'NVV-Link'),
    path.join(os.homedir(), '文档', 'NVV-Link')
  ]
  const uniqueDirs = Array.from(new Set(dirs.filter(Boolean).map((d) => path.resolve(d))))
  let best = null
  let bestTs = -1

  for (const dir of uniqueDirs) {
    const primary = path.join(dir, 'chat-store.json')
    const backup = path.join(dir, 'chat-store.json.bak')
    let picked = null
    let pickedTs = 0

    for (const file of [primary, backup]) {
      try {
        if (!fs.existsSync(file)) continue
        const raw = fs.readFileSync(file, 'utf8')
        if (!raw || !raw.trim()) continue
        const parsed = JSON.parse(raw)
        if (!isValidStoreSnapshot(parsed)) continue
        if (!hasStoreHistory(parsed) && best && hasStoreHistory(best)) continue
        const stat = fs.statSync(file)
        picked = parsed
        pickedTs = Number(parsed.savedAt) || stat.mtimeMs || 0
        break
      } catch (err) {
        console.warn(`[ChatStore] Failed to load ${file}:`, err.message)
      }
    }

    if (picked) {
      const hasHist = hasStoreHistory(picked)
      const bestHasHist = best ? hasStoreHistory(best) : false
      if (
        !best ||
        (hasHist && !bestHasHist) ||
        (hasHist === bestHasHist && pickedTs > bestTs)
      ) {
        best = picked
        bestTs = pickedTs
      }
    }
  }
  return best
}

let lastSaveDiag = {
  ok: true,
  savedAt: 0,
  primaryPath: '',
  fallbackPath: '',
  primaryOk: true,
  fallbackOk: true,
  primaryError: '',
  fallbackError: '',
  skippedEmpty: false
}

function writeSnapshotToDir(targetDir, snapshot, jsonText) {
  const file = path.join(targetDir, 'chat-store.json')
  try {
    fs.mkdirSync(targetDir, { recursive: true })
    if (!snapshot.forceEmpty && !hasStoreHistory(snapshot) && fs.existsSync(file)) {
      try {
        const existing = JSON.parse(fs.readFileSync(file, 'utf8'))
        if (hasStoreHistory(existing)) {
          return { ok: true, skippedEmpty: true, error: '' }
        }
      } catch {
        // existing file unreadable, allow overwrite
      }
    }
    if (fs.existsSync(file)) {
      try {
        const stat = fs.statSync(file)
        if (stat.size > 2) {
          fs.copyFileSync(file, `${file}.bak`)
        }
      } catch {
        // ignore backup copy error
      }
    }
    const tmp = `${file}.tmp`
    fs.writeFileSync(tmp, jsonText, 'utf8')
    try {
      fs.renameSync(tmp, file)
    } catch (renameErr) {
      // Fallback for Windows OneDrive/antivirus EPERM/EBUSY file locks on rename
      fs.writeFileSync(file, jsonText, 'utf8')
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp)
      } catch {
        // ignore cleanup error
      }
      logStartup(`[ChatStore] renameSync fallback used for ${file}: ${renameErr.message}`)
    }
    return { ok: true, skippedEmpty: false, error: '' }
  } catch (err) {
    const msg = err?.message || String(err)
    logStartup(`[ChatStore] Failed to save ${file}: ${msg}`)
    console.warn(`[ChatStore] Failed to save ${targetDir}:`, msg)
    return { ok: false, skippedEmpty: false, error: msg }
  }
}

let latestChatStoreSnapshot = null
function saveChatStoreSync(snapshotInput) {
  let snapshot = snapshotInput
  let jsonText = ''
  if (typeof snapshotInput === 'string') {
    jsonText = snapshotInput
    try {
      snapshot = JSON.parse(snapshotInput)
    } catch (err) {
      logStartup(`[ChatStore] Invalid JSON snapshot passed to saveChatStoreSync: ${err.message}`)
      return { ok: false, error: err.message }
    }
  }
  if (!snapshot || typeof snapshot !== 'object') {
    return { ok: false, error: '无效的快照对象' }
  }
  if (!jsonText) {
    try {
      jsonText = JSON.stringify(snapshot)
    } catch (err) {
      logStartup(`[ChatStore] Failed to stringify snapshot: ${err.message}`)
      return { ok: false, error: err.message }
    }
  }
  const primaryDir = getChatStoreDir()
  const userDataDir = app.getPath('userData')
  const sameDir = path.resolve(primaryDir) === path.resolve(userDataDir)
  const primaryRes = writeSnapshotToDir(primaryDir, snapshot, jsonText)
  const fallbackRes = sameDir ? primaryRes : writeSnapshotToDir(userDataDir, snapshot, jsonText)
  const okAny = primaryRes.ok || fallbackRes.ok
  // Release large snapshot memory immediately once persisted to disk; only retain if both writes failed
  latestChatStoreSnapshot = okAny ? null : jsonText
  lastSaveDiag = {
    ok: okAny,
    savedAt: Date.now(),
    primaryPath: path.join(primaryDir, 'chat-store.json'),
    fallbackPath: path.join(userDataDir, 'chat-store.json'),
    primaryOk: primaryRes.ok,
    fallbackOk: fallbackRes.ok,
    primaryError: primaryRes.error || '',
    fallbackError: fallbackRes.error || '',
    skippedEmpty: Boolean(primaryRes.skippedEmpty && fallbackRes.skippedEmpty)
  }
  return lastSaveDiag
}

function getChatStoreDiag() {
  const primaryDir = getChatStoreDir()
  const fallbackDir = app.getPath('userData')
  const v2Primary = chatStorageV2.getStorageV2Stats(primaryDir)
  const v2Fallback = chatStorageV2.getStorageV2Stats(fallbackDir)
  const inspectFile = (filePath) => {
    try {
      if (!fs.existsSync(filePath)) return { path: filePath, exists: false, size: 0, mtimeMs: 0 }
      const stat = fs.statSync(filePath)
      return { path: filePath, exists: true, size: stat.size, mtimeMs: stat.mtimeMs }
    } catch (err) {
      return { path: filePath, exists: false, size: 0, mtimeMs: 0, error: err.message }
    }
  }
  const primaryLegacy = inspectFile(getChatStoreFilePath())
  const fallbackLegacy = inspectFile(path.join(fallbackDir, 'chat-store.json'))
  return {
    primary: v2Primary.exists
      ? { path: chatStorageV2.getMetaPath(primaryDir), exists: true, size: v2Primary.size, mtimeMs: v2Primary.mtimeMs, fileCount: v2Primary.fileCount }
      : primaryLegacy,
    fallback: v2Fallback.exists
      ? { path: chatStorageV2.getMetaPath(fallbackDir), exists: true, size: v2Fallback.size, mtimeMs: v2Fallback.mtimeMs, fileCount: v2Fallback.fileCount }
      : fallbackLegacy,
    lastSave: lastSaveDiag
  }
}

function getDefaultSaveDir() {
  return path.join(app.getPath('downloads'), 'NVV-Link')
}

function getServerDataDir() {
  return path.join(app.getPath('userData'), 'server-data')
}

function loadDesktopConfig() {
  try {
    const file = getConfigFilePath()
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
      desktopConfig = { ...DEFAULT_DESKTOP_CONFIG, ...parsed }
    }
  } catch {
    desktopConfig = { ...DEFAULT_DESKTOP_CONFIG }
  }
  if (!desktopConfig.autoSaveDir) {
    desktopConfig.autoSaveDir = getDefaultSaveDir()
  }
  if (!desktopConfig.chatStoreDir) {
    desktopConfig.chatStoreDir = process.env.NVV_DATA_DIR || getDefaultChatStoreDir()
  }
}

async function saveDesktopConfig(nextConfig) {
  const prevChatStoreDir = getChatStoreDir()
  desktopConfig = { ...desktopConfig, ...nextConfig }
  if (!desktopConfig.autoSaveDir) {
    desktopConfig.autoSaveDir = getDefaultSaveDir()
  }
  if (!desktopConfig.chatStoreDir) {
    desktopConfig.chatStoreDir = process.env.NVV_DATA_DIR || getDefaultChatStoreDir()
  }
  const nextChatStoreDir = getChatStoreDir()
  if (nextChatStoreDir !== prevChatStoreDir) {
    try {
      fs.mkdirSync(nextChatStoreDir, { recursive: true })
      const oldFile = path.join(prevChatStoreDir, 'chat-store.json')
      const newFile = path.join(nextChatStoreDir, 'chat-store.json')
      if (latestChatStoreSnapshot) {
        saveChatStoreSync(latestChatStoreSnapshot)
      } else if (fs.existsSync(oldFile) && !fs.existsSync(newFile)) {
        fs.copyFileSync(oldFile, newFile)
      }
      const oldMeta = chatStorageV2.getMetaPath(prevChatStoreDir)
      const newMeta = chatStorageV2.getMetaPath(nextChatStoreDir)
      if (fs.existsSync(oldMeta) && !fs.existsSync(newMeta)) {
        fs.copyFileSync(oldMeta, newMeta)
      }
      for (const sub of ['sessions', 'media']) {
        const srcSub = path.join(prevChatStoreDir, sub)
        const dstSub = path.join(nextChatStoreDir, sub)
        if (fs.existsSync(srcSub) && !fs.existsSync(dstSub)) {
          fs.cpSync(srcSub, dstSub, { recursive: true })
        }
      }
    } catch (err) {
      console.warn('[ChatStore] Migration warning:', err.message)
    }
  }
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true })
    fs.writeFileSync(getConfigFilePath(), JSON.stringify(desktopConfig, null, 2), 'utf8')
  } catch (err) {
    console.error('[Config] Failed to save desktop config:', err.message)
  }

  registerGlobalHotkeys()
  if (remoteHostBarWindow && !remoteHostBarWindow.isDestroyed() && !remoteHostBarWindow.webContents.isLoading()) {
    remoteHostBarState.language = desktopConfig.language || 'zh-CN'
    remoteHostBarWindow.webContents.send('remote-host-bar:state', remoteHostBarState)
  }
  try {
    await lanP2p.updateConfig({
      bindInterface: desktopConfig.bindInterface,
      port: desktopConfig.serverPort,
      whitelistSubnets: desktopConfig.whitelistSubnets,
      autoAcceptFiles: desktopConfig.autoAcceptFiles,
      autoAcceptMaxMB: desktopConfig.autoAcceptMaxMB,
      blockDangerousAutoAccept: desktopConfig.blockDangerousAutoAccept,
      autoSaveDir: desktopConfig.autoSaveDir
    })
  } catch (err) {
    console.warn('[Config] lanP2p.updateConfig warning:', err.message)
  }
  try {
    await ipmsgCompat.updateConfig({
      enabled: desktopConfig.ipmsg2425Enabled !== false,
      port: Number(desktopConfig.ipmsgPort) || 2425,
      whitelistSubnets: desktopConfig.whitelistSubnets,
      autoAcceptFiles: desktopConfig.autoAcceptFiles,
      autoAcceptMaxMB: desktopConfig.autoAcceptMaxMB,
      blockDangerousAutoAccept: desktopConfig.blockDangerousAutoAccept,
      autoSaveDir: desktopConfig.autoSaveDir
    })
  } catch (err) {
    console.warn('[Config] ipmsgCompat.updateConfig warning:', err.message)
  }

  return desktopConfig
}

function registerGlobalHotkeys() {
  globalShortcut.unregisterAll()

  if (desktopConfig.showHotkey) {
    const accel = desktopConfig.showHotkey.replace(/Ctrl/gi, 'CommandOrControl')
    try {
      globalShortcut.register(accel, () => {
        if (!mainWindow) return
        if (mainWindow.isVisible() && mainWindow.isFocused()) {
          mainWindow.hide()
        } else {
          showMainWindow()
        }
      })
    } catch (err) {
      console.warn('[Hotkey] Failed to register showHotkey:', accel, err.message)
    }
  }

  if (desktopConfig.screenshotHotkey) {
    const accel = desktopConfig.screenshotHotkey.replace(/Ctrl/gi, 'CommandOrControl')
    try {
      globalShortcut.register(accel, async () => {
        const focusedWin = BrowserWindow.getFocusedWindow()
        const isChatWinFocused =
          Boolean(focusedWin && !focusedWin.isDestroyed()) &&
          (focusedWin === mainWindow || [...chatPopoutWindows.values()].includes(focusedWin))
        screenshotPasteToDraftOnConfirm = isChatWinFocused
        screenshotTargetWebContents = isChatWinFocused ? focusedWin.webContents : null
        await captureAndSendScreenshot()
      })
    } catch (err) {
      console.warn('[Hotkey] Failed to register screenshotHotkey:', accel, err.message)
    }
  }

  if (remoteHostBarWindow && !remoteHostBarWindow.isDestroyed() && remoteHostBarWindow.isVisible()) {
    registerRemoteHostHotkeys()
  }
}

function registerRemoteHostHotkeys() {
  try {
    globalShortcut.register('CommandOrControl+Alt+P', () => {
      safeSendToRenderer('remote-host-bar:action', 'toggle-control')
    })
  } catch (err) {
    console.warn('[Hotkey] Failed to register remote pause shortcut:', err.message)
  }
  try {
    globalShortcut.register('CommandOrControl+Alt+Q', () => {
      hideRemoteHostBar()
      safeSendToRenderer('remote-host-bar:action', 'stop')
    })
  } catch (err) {
    console.warn('[Hotkey] Failed to register remote stop shortcut:', err.message)
  }
}

function unregisterRemoteHostHotkeys() {
  try {
    globalShortcut.unregister('CommandOrControl+Alt+P')
    globalShortcut.unregister('CommandOrControl+Alt+Q')
  } catch {}
}

let cropWindow = null
let cropPendingBounds = null
let cropReadyTimer = null
let cropHiddenMainWindow = false
const pinWindows = new Set()
let imagePreviewWindow = null
let screenCrackWindow = null

function showScreenCrackOverlay(text = '') {
  if (desktopConfig.enableScreenCrackNudge === false) return
  if (screenCrackWindow && !screenCrackWindow.isDestroyed()) {
    screenCrackWindow.close()
  }
  const primary = screen.getPrimaryDisplay()
  const { x, y, width, height } = primary.bounds
  screenCrackWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    resizable: false,
    hasShadow: false,
    enableLargerThanScreen: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  screenCrackWindow.setIgnoreMouseEvents(true, { forward: true })
  screenCrackWindow.setAlwaysOnTop(true, 'screen-saver')
  screenCrackWindow.loadFile(path.join(__dirname, 'screenCrack.html'), {
    query: text ? { text } : {}
  })
  setTimeout(() => {
    if (screenCrackWindow && !screenCrackWindow.isDestroyed()) {
      screenCrackWindow.close()
      screenCrackWindow = null
    }
  }, 2350)
}

function resolveImageItemLocalFile(item) {
  if (!item || typeof item !== 'object') return ''
  for (const candidate of [item.localPath, item.savedLocalPath, item.filePath]) {
    if (candidate && typeof candidate === 'string' && !candidate.includes('\0') && fs.existsSync(candidate)) {
      return candidate
    }
  }
  if (item.url && chatStorageV2.isMediaUrl(item.url)) {
    return chatStorageV2.resolveMediaFilePath(item.url, getChatStoreScanDirs())
  }
  return ''
}

function getPreviewWindowBoundsForItem(item) {
  const cursorPoint = screen.getCursorScreenPoint()
  const targetDisplay = screen.getDisplayNearestPoint(cursorPoint) || screen.getPrimaryDisplay()
  const workArea = targetDisplay.workArea || targetDisplay.bounds
  const scale = Math.max(1, targetDisplay.scaleFactor || 1)
  let imgW = 760
  let imgH = 560

  try {
    let img = null
    const localFile = resolveImageItemLocalFile(item)
    if (localFile) {
      img = nativeImage.createFromPath(localFile)
    } else if (item?.url && String(item.url).startsWith('data:image/')) {
      img = nativeImage.createFromDataURL(item.url)
    }
    if (img && !img.isEmpty()) {
      const sz = img.getSize()
      if (sz.width > 0 && sz.height > 0) {
        imgW = Math.round(sz.width / scale)
        imgH = Math.round(sz.height / scale)
      }
    }
  } catch {
    // fallback default size
  }

  const maxW = Math.max(520, Math.round(workArea.width * 0.9))
  const maxH = Math.max(420, Math.round(workArea.height * 0.9))
  const minW = 460
  const minH = 360

  let contentW = imgW + 24
  let contentH = imgH + 64 // 48px bottom toolbar + 16px margin
  if (contentW > maxW || contentH > maxH) {
    const ratio = Math.min((maxW - 24) / Math.max(1, imgW), (maxH - 64) / Math.max(1, imgH))
    contentW = Math.round(imgW * ratio) + 24
    contentH = Math.round(imgH * ratio) + 64
  }
  const width = Math.max(minW, Math.min(maxW, contentW))
  const height = Math.max(minH, Math.min(maxH, contentH))
  const x = workArea.x + Math.round((workArea.width - width) / 2)
  const y = workArea.y + Math.round((workArea.height - height) / 2)
  return { x, y, width, height }
}

function openStandaloneImageWindow(input) {
  const payload =
    typeof input === 'string'
      ? { url: input, items: [{ url: input }], index: 0 }
      : input && typeof input === 'object'
        ? input
        : null
  if (!payload) return
  const activeItem =
    (Array.isArray(payload.items) && payload.items[Number(payload.index) || 0]) ||
    (payload.url ? { url: payload.url } : null)
  const trimmed = String(activeItem?.url || '').trim()
  if (!/^(nvv-media:\/\/|data:image\/|https?:\/\/)/i.test(trimmed)) return

  const bounds = getPreviewWindowBoundsForItem(activeItem)
  if (imagePreviewWindow && !imagePreviewWindow.isDestroyed()) {
    if (imagePreviewWindow.isMinimized()) imagePreviewWindow.restore()
    if (!imagePreviewWindow.isMaximized()) {
      imagePreviewWindow.setContentSize(bounds.width, bounds.height)
      imagePreviewWindow.setPosition(bounds.x, bounds.y)
    }
    imagePreviewWindow.show()
    imagePreviewWindow.focus()
    imagePreviewWindow.webContents.send('image-window:init', payload)
    return
  }
  imagePreviewWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: 420,
    minHeight: 320,
    useContentSize: true,
    title: '图片',
    backgroundColor: '#FFFFFF',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    webPreferences: {
      preload: path.join(__dirname, 'imagePreviewPreload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  imagePreviewWindow.setMenuBarVisibility(false)
  imagePreviewWindow.loadFile(path.join(__dirname, 'imagePreview.html'))
  imagePreviewWindow.webContents.once('did-finish-load', () => {
    imagePreviewWindow?.webContents.send('image-window:init', payload)
  })
  imagePreviewWindow.on('closed', () => {
    imagePreviewWindow = null
  })
}

let supportWindow = null

function openSupportWindow(tab = 'sponsor') {
  const targetTab = tab === 'opensource' ? 'opensource' : 'sponsor'
  if (supportWindow && !supportWindow.isDestroyed()) {
    if (supportWindow.isMinimized()) supportWindow.restore()
    supportWindow.show()
    supportWindow.focus()
    supportWindow.webContents.send('support:switch-tab', targetTab)
    return { ok: true }
  }
  supportWindow = new BrowserWindow({
    width: 452,
    height: 492,
    frame: false,
    titleBarStyle: 'hidden',
    resizable: false,
    maximizable: false,
    title: '开源与支持 - 内网Link',
    backgroundColor: '#FFFFFF',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  supportWindow.setMenuBarVisibility(false)
  supportWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {})
    }
    return { action: 'deny' }
  })
  const searchStr = `?window=support&tab=${encodeURIComponent(targetTab)}`
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    supportWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}${searchStr}`)
  } else if (isDev) {
    supportWindow.loadURL(`http://localhost:5173${searchStr}`)
  } else {
    supportWindow.loadFile(path.join(__dirname, '../dist/index.html'), { search: searchStr })
  }
  supportWindow.once('ready-to-show', () => {
    if (supportWindow && !supportWindow.isDestroyed()) {
      supportWindow.show()
    }
  })
  setTimeout(() => {
    if (supportWindow && !supportWindow.isDestroyed() && !supportWindow.isVisible()) {
      supportWindow.show()
    }
  }, 800)
  supportWindow.on('closed', () => {
    supportWindow = null
  })
  return { ok: true }
}

let chatFilesWindow = null

function openChatFilesWindow() {
  if (chatFilesWindow && !chatFilesWindow.isDestroyed()) {
    if (chatFilesWindow.isMinimized()) chatFilesWindow.restore()
    chatFilesWindow.show()
    chatFilesWindow.focus()
    return { ok: true }
  }
  chatFilesWindow = new BrowserWindow({
    width: 880,
    height: 620,
    minWidth: 720,
    minHeight: 480,
    frame: false,
    titleBarStyle: 'hidden',
    resizable: true,
    maximizable: true,
    title: '聊天文件 - 内网Link',
    backgroundColor: '#FFFFFF',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  chatFilesWindow.setMenuBarVisibility(false)
  const searchStr = '?window=chat-files'
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    chatFilesWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}${searchStr}`)
  } else if (isDev) {
    chatFilesWindow.loadURL(`http://localhost:5173${searchStr}`)
  } else {
    chatFilesWindow.loadFile(path.join(__dirname, '../dist/index.html'), { search: searchStr })
  }
  chatFilesWindow.once('ready-to-show', () => {
    if (chatFilesWindow && !chatFilesWindow.isDestroyed()) {
      chatFilesWindow.show()
    }
  })
  setTimeout(() => {
    if (chatFilesWindow && !chatFilesWindow.isDestroyed() && !chatFilesWindow.isVisible()) {
      chatFilesWindow.show()
    }
  }, 800)
  chatFilesWindow.on('closed', () => {
    chatFilesWindow = null
  })
  return { ok: true }
}

let updateWindow = null
let latestUpdateInfo = null

const chatPopoutWindows = new Map()
const popoutInitStates = new Map()
let screenshotTargetWebContents = null
let screenshotPasteToDraftOnConfirm = false

function openChatPopoutWindow(payload = {}) {
  const sessionId = String(payload?.sessionId || '').trim()
  if (!sessionId) return { ok: false, error: 'missing sessionId' }
  if (payload.initState) {
    popoutInitStates.set(sessionId, payload.initState)
  }
  const title = String(payload?.title || '聊天窗口').trim()
  const existing = chatPopoutWindows.get(sessionId)
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) existing.restore()
    if (title) existing.setTitle(title)
    existing.show()
    existing.focus()
    if (payload.initState) {
      existing.webContents.send('chat-popout:state-updated', payload.initState)
    }
    return { ok: true, reused: true }
  }
  const win = new BrowserWindow({
    width: 820,
    height: 660,
    minWidth: 500,
    minHeight: 420,
    frame: false,
    titleBarStyle: 'hidden',
    resizable: true,
    maximizable: true,
    minimizable: true,
    title,
    backgroundColor: '#F5F6F7',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  win.setMenuBarVisibility(false)
  chatPopoutWindows.set(sessionId, win)

  const searchStr = `?window=chat&sessionId=${encodeURIComponent(sessionId)}`
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(`${process.env.VITE_DEV_SERVER_URL}${searchStr}`)
  } else if (isDev) {
    win.loadURL(`http://localhost:5173${searchStr}`)
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), { search: searchStr })
  }

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show()
      win.focus()
    }
  })
  setTimeout(() => {
    if (!win.isDestroyed() && !win.isVisible()) {
      win.show()
    }
  }, 800)

  win.on('focus', () => {
    safeSendToRenderer('chat-popout:focus-change', { sessionId, focused: true })
  })
  win.on('blur', () => {
    safeSendToRenderer('chat-popout:focus-change', { sessionId, focused: false })
  })
  win.on('maximize', () => {
    if (!win.isDestroyed()) win.webContents.send('window:maximized-change', true)
  })
  win.on('unmaximize', () => {
    if (!win.isDestroyed()) win.webContents.send('window:maximized-change', false)
  })
  win.on('closed', () => {
    chatPopoutWindows.delete(sessionId)
    popoutInitStates.delete(sessionId)
    safeSendToRenderer('chat-popout:closed', sessionId)
  })

  return { ok: true }
}

function openUpdateWindow(info = null) {
  if (info && typeof info === 'object') {
    latestUpdateInfo = info
  }
  if (updateWindow && !updateWindow.isDestroyed()) {
    if (updateWindow.isMinimized()) updateWindow.restore()
    updateWindow.show()
    updateWindow.focus()
    if (latestUpdateInfo) {
      updateWindow.webContents.send('update:info', latestUpdateInfo)
    }
    return { ok: true }
  }
  updateWindow = new BrowserWindow({
    width: 460,
    height: 430,
    minWidth: 380,
    minHeight: 340,
    frame: false,
    titleBarStyle: 'hidden',
    resizable: true,
    maximizable: false,
    title: '发现新版本 - 内网Link',
    backgroundColor: '#FFFFFF',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  updateWindow.setMenuBarVisibility(false)
  updateWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {})
    }
    return { action: 'deny' }
  })
  const searchStr = '?window=update'
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    updateWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}${searchStr}`)
  } else if (isDev) {
    updateWindow.loadURL(`http://localhost:5173${searchStr}`)
  } else {
    updateWindow.loadFile(path.join(__dirname, '../dist/index.html'), { search: searchStr })
  }
  updateWindow.once('ready-to-show', () => {
    if (updateWindow && !updateWindow.isDestroyed()) {
      updateWindow.show()
    }
  })
  setTimeout(() => {
    if (updateWindow && !updateWindow.isDestroyed() && !updateWindow.isVisible()) {
      updateWindow.show()
    }
  }, 800)
  updateWindow.on('closed', () => {
    updateWindow = null
  })
  return { ok: true }
}

let whatsNewWindow = null

function markWhatsNewSeen(version) {
  const ver = String(version || app.getVersion() || '').trim()
  if (!ver) return
  if (desktopConfig.lastSeenWhatsNewVersion !== ver) {
    desktopConfig.lastSeenWhatsNewVersion = ver
    saveDesktopConfig()
  }
}

function openWhatsNewWindow(version = '') {
  const ver = String(version || app.getVersion() || '').trim()
  if (whatsNewWindow && !whatsNewWindow.isDestroyed()) {
    if (whatsNewWindow.isMinimized()) whatsNewWindow.restore()
    whatsNewWindow.show()
    whatsNewWindow.focus()
    return { ok: true }
  }
  whatsNewWindow = new BrowserWindow({
    width: 560,
    height: 620,
    minWidth: 460,
    minHeight: 420,
    center: true,
    frame: false,
    resizable: true,
    minimizable: true,
    maximizable: false,
    backgroundColor: '#FFFFFF',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  whatsNewWindow.setMenuBarVisibility(false)
  whatsNewWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {})
    }
    return { action: 'deny' }
  })
  const searchStr = `?window=whats-new&version=${encodeURIComponent(ver)}`
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    whatsNewWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}${searchStr}`)
  } else if (isDev) {
    whatsNewWindow.loadURL(`http://localhost:5173${searchStr}`)
  } else {
    whatsNewWindow.loadFile(path.join(__dirname, '../dist/index.html'), { search: searchStr })
  }
  whatsNewWindow.once('ready-to-show', () => {
    if (whatsNewWindow && !whatsNewWindow.isDestroyed()) {
      whatsNewWindow.show()
      whatsNewWindow.focus()
    }
  })
  setTimeout(() => {
    if (whatsNewWindow && !whatsNewWindow.isDestroyed() && !whatsNewWindow.isVisible()) {
      whatsNewWindow.show()
    }
  }, 800)
  whatsNewWindow.on('closed', () => {
    markWhatsNewSeen(ver)
    whatsNewWindow = null
  })
  return { ok: true }
}

let settingsWindow = null
let latestSettingsInitState = null

function openSettingsWindow({ tab = 'system', initState = null } = {}) {
  latestSettingsInitState = { ...(initState || {}), activeTab: tab || initState?.activeTab || 'system' }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore()
    settingsWindow.show()
    settingsWindow.focus()
    settingsWindow.webContents.send('settings:switch-tab', latestSettingsInitState)
    return { ok: true }
  }
  settingsWindow = new BrowserWindow({
    width: 740,
    height: 580,
    minWidth: 640,
    minHeight: 480,
    frame: false,
    titleBarStyle: 'hidden',
    resizable: true,
    maximizable: false,
    title: '设置 - 内网Link',
    backgroundColor: '#FFFFFF',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  settingsWindow.setMenuBarVisibility(false)
  settingsWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {})
    }
    return { action: 'deny' }
  })
  const searchStr = `?window=settings&tab=${encodeURIComponent(tab || 'system')}`
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    settingsWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}${searchStr}`)
  } else if (isDev) {
    settingsWindow.loadURL(`http://localhost:5173${searchStr}`)
  } else {
    settingsWindow.loadFile(path.join(__dirname, '../dist/index.html'), { search: searchStr })
  }
  settingsWindow.once('ready-to-show', () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.show()
    }
  })
  setTimeout(() => {
    if (settingsWindow && !settingsWindow.isDestroyed() && !settingsWindow.isVisible()) {
      settingsWindow.show()
    }
  }, 800)
  settingsWindow.on('closed', () => {
    settingsWindow = null
  })
  return { ok: true }
}

function safeSendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

function cleanupCropWindow() {
  if (cropReadyTimer) {
    clearTimeout(cropReadyTimer)
    cropReadyTimer = null
  }
  cropPendingBounds = null
  if (cropWindow && !cropWindow.isDestroyed()) {
    cropWindow.close()
  }
  cropWindow = null
}

let cropHiddenViaOpacity = false

function restoreMainWindowIfHiddenByCrop() {
  if (cropHiddenViaOpacity) {
    cropHiddenViaOpacity = false
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setIgnoreMouseEvents(false)
      mainWindow.setOpacity(1)
      mainWindow.focus()
    }
  }
  if (cropHiddenMainWindow) {
    cropHiddenMainWindow = false
    showMainWindow()
  }
}

function createPinWindow(payload = {}) {
  const { dataUrl = '', x = 100, y = 100, width = 200, height = 200 } = payload
  if (!dataUrl) return null
  const w = Math.max(24, Math.round(width))
  const h = Math.max(24, Math.round(height))
  const win = new BrowserWindow({
    x: Math.round(x),
    y: Math.round(y),
    width: w,
    height: h,
    minWidth: 24,
    minHeight: 24,
    useContentSize: true,
    frame: false,
    transparent: false,
    backgroundColor: '#14171c',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    movable: true,
    hasShadow: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'screenshotPinPreload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  pinWindows.add(win)
  win.setAlwaysOnTop(true, 'screen-saver')
  win.loadFile(path.join(__dirname, 'screenshotPin.html'))
  win.webContents.once('did-finish-load', () => {
    if (win.isDestroyed()) return
    win.setBounds({ x: Math.round(x), y: Math.round(y), width: w, height: h })
    win.webContents.send('pin:init', { dataUrl, x: Math.round(x), y: Math.round(y), width: w, height: h })
    win.show()
    win.focus()
  })
  win.on('closed', () => {
    pinWindows.delete(win)
  })
  return win
}

async function captureAndSendScreenshot({ hideWindow = false } = {}) {
  if (cropWindow && !cropWindow.isDestroyed()) {
    cropWindow.focus()
    return { ok: true }
  }
  const wasVisible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible())
  cropHiddenMainWindow = false
  cropHiddenViaOpacity = false
  try {
    if (hideWindow && wasVisible) {
      if (process.platform === 'win32') {
        mainWindow.setIgnoreMouseEvents(true)
        mainWindow.setOpacity(0)
        cropHiddenViaOpacity = true
        await new Promise((resolve) => setTimeout(resolve, 45))
      } else {
        mainWindow.hide()
        cropHiddenMainWindow = true
        await new Promise((resolve) => setTimeout(resolve, 90))
      }
    }
    const cursorPoint = screen.getCursorScreenPoint()
    const targetDisplay = screen.getDisplayNearestPoint(cursorPoint) || screen.getPrimaryDisplay()
    const { x, y, width, height } = targetDisplay.bounds
    const scale = Math.max(1, targetDisplay.scaleFactor || 1)
    const targetPixelWidth = Math.round(width * scale)
    const targetPixelHeight = Math.round(height * scale)

    cropPendingBounds = { x, y, width, height }
    cropWindow = new BrowserWindow({
      x,
      y,
      width,
      height,
      frame: false,
      transparent: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      fullscreen: false,
      fullscreenable: false,
      enableLargerThanScreen: true,
      hasShadow: false,
      show: false,
      backgroundColor: '#111111',
      webPreferences: {
        preload: path.join(__dirname, 'screenshotCropPreload.cjs'),
        contextIsolation: true,
        nodeIntegration: false
      }
    })
    const showCropWindowNow = () => {
      if (cropReadyTimer) {
        clearTimeout(cropReadyTimer)
        cropReadyTimer = null
      }
      if (!cropWindow || cropWindow.isDestroyed()) return
      if (cropPendingBounds) {
        cropWindow.setBounds(cropPendingBounds)
      }
      cropWindow.setAlwaysOnTop(true, 'screen-saver')
      if (!cropWindow.isVisible()) {
        cropWindow.show()
      }
      cropWindow.focus()
    }

    const loadPromise = new Promise((resolve) => {
      cropWindow.webContents.once('did-finish-load', resolve)
    })
    cropWindow.on('closed', () => {
      if (cropReadyTimer) {
        clearTimeout(cropReadyTimer)
        cropReadyTimer = null
      }
      cropPendingBounds = null
      cropWindow = null
      if (cropHiddenViaOpacity || cropHiddenMainWindow) {
        restoreMainWindowIfHiddenByCrop()
      }
    })
    cropWindow.loadFile(path.join(__dirname, 'screenshotCrop.html'))

    const [sources] = await Promise.all([
      desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: targetPixelWidth, height: targetPixelHeight },
        fetchWindowIcons: false
      }),
      loadPromise
    ])

    if (sources.length > 0 && cropWindow && !cropWindow.isDestroyed()) {
      const matchedSource =
        sources.find((s) => String(s.display_id) === String(targetDisplay.id)) || sources[0]
      const thumb = matchedSource.thumbnail
      const thumbSize = thumb.getSize()
      const rawBitmap = thumb.toBitmap()
      const expectedBytes = thumbSize.width * thumbSize.height * 4
      const initPayload = {
        width: thumbSize.width,
        height: thumbSize.height,
        displayX: x,
        displayY: y,
        displayWidth: width,
        displayHeight: height,
        scaleFactor: scale
      }
      if (rawBitmap && expectedBytes > 0 && rawBitmap.length === expectedBytes) {
        initPayload.bitmap = rawBitmap
      } else {
        initPayload.dataUrl = thumb.toDataURL()
      }
      cropWindow.webContents.send('crop:init-image', initPayload)
      cropReadyTimer = setTimeout(showCropWindowNow, 450)
      return { ok: true }
    }
    cleanupCropWindow()
  } catch (err) {
    console.warn('[Screenshot] Capture failed:', err.message)
    cleanupCropWindow()
  }
  restoreMainWindowIfHiddenByCrop()
  return { ok: false }
}

ipcMain.on('screenshot:crop-ready', () => {
  if (cropReadyTimer) {
    clearTimeout(cropReadyTimer)
    cropReadyTimer = null
  }
  if (!cropWindow || cropWindow.isDestroyed()) return
  if (cropPendingBounds) {
    cropWindow.setBounds(cropPendingBounds)
  }
  cropWindow.setAlwaysOnTop(true, 'screen-saver')
  if (!cropWindow.isVisible()) {
    cropWindow.show()
  }
  cropWindow.focus()
})

ipcMain.on('screenshot:crop-confirm', (_event, croppedDataUrl) => {
  cleanupCropWindow()
  if (cropHiddenViaOpacity && mainWindow && !mainWindow.isDestroyed()) {
    cropHiddenViaOpacity = false
    mainWindow.setIgnoreMouseEvents(false)
    mainWindow.setOpacity(1)
  }
  cropHiddenMainWindow = false
  showMainWindow()
  if (croppedDataUrl) {
    try {
      const img = nativeImage.createFromDataURL(croppedDataUrl)
      if (!img.isEmpty()) {
        clipboard.writeImage(img)
      }
    } catch {
      // ignore clipboard write errors
    }
    const shouldPasteToDraft = screenshotPasteToDraftOnConfirm
    const target =
      screenshotTargetWebContents && !screenshotTargetWebContents.isDestroyed()
        ? screenshotTargetWebContents
        : mainWindow?.webContents
    screenshotPasteToDraftOnConfirm = false
    screenshotTargetWebContents = null
    if (shouldPasteToDraft && target && !target.isDestroyed()) {
      const storedUrl = chatStorageV2.externalizeDataUrl(croppedDataUrl, getChatStoreScanDirs())
      target.send('screenshot:captured', storedUrl)
    }
  } else {
    screenshotPasteToDraftOnConfirm = false
    screenshotTargetWebContents = null
  }
})

ipcMain.on('screenshot:crop-copy', (_event, croppedDataUrl) => {
  cleanupCropWindow()
  if (croppedDataUrl) {
    const img = nativeImage.createFromDataURL(croppedDataUrl)
    if (!img.isEmpty()) {
      clipboard.writeImage(img)
    }
  }
  restoreMainWindowIfHiddenByCrop()
})

ipcMain.handle('screenshot:crop-save', async (_event, croppedDataUrl) => {
  if (!croppedDataUrl) return { ok: false, canceled: true }
  cleanupCropWindow()
  try {
    const now = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const defaultName = `NVVLink截图_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.png`
    const result = await dialog.showSaveDialog({
      title: '保存截图',
      defaultPath: path.join(app.getPath('pictures') || app.getPath('desktop'), defaultName),
      filters: [{ name: 'PNG 图片', extensions: ['png'] }]
    })
    restoreMainWindowIfHiddenByCrop()
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true }
    }
    const img = nativeImage.createFromDataURL(croppedDataUrl)
    fs.writeFileSync(result.filePath, img.toPNG())
    return { ok: true, filePath: result.filePath }
  } catch (err) {
    restoreMainWindowIfHiddenByCrop()
    return { ok: false, error: err.message }
  }
})

ipcMain.on('screenshot:crop-pin', (_event, payload) => {
  cleanupCropWindow()
  restoreMainWindowIfHiddenByCrop()
  createPinWindow(payload)
})

ipcMain.on('screenshot:copy-text', (_event, text) => {
  if (typeof text === 'string' && text.length > 0) {
    clipboard.writeText(text)
  }
})

ipcMain.on('screenshot:crop-cancel', () => {
  cleanupCropWindow()
  restoreMainWindowIfHiddenByCrop()
})

ipcMain.on('pin:set-bounds', (event, bounds) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win || win.isDestroyed() || !bounds) return
  win.setBounds({
    x: Math.round(bounds.x),
    y: Math.round(bounds.y),
    width: Math.max(24, Math.round(bounds.width)),
    height: Math.max(24, Math.round(bounds.height))
  })
})

ipcMain.on('pin:copy-image', (_event, dataUrl) => {
  if (!dataUrl) return
  const img = nativeImage.createFromDataURL(dataUrl)
  if (!img.isEmpty()) {
    clipboard.writeImage(img)
  }
})

ipcMain.on('pin:set-opacity', (event, opacity) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win || win.isDestroyed()) return
  const safe = Math.max(0.25, Math.min(1, Number(opacity) || 1))
  win.setOpacity(safe)
})

ipcMain.handle('pin:context-menu', (event, state = {}) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win || win.isDestroyed()) return null
  return new Promise((resolve) => {
    let resolved = false
    const finish = (val) => {
      if (resolved) return
      resolved = true
      resolve(val)
    }
    const menu = Menu.buildFromTemplate([
      { label: '复制图片 (Ctrl+C)', click: () => finish('copy') },
      { label: '还原 1:1 大小 (0)', click: () => finish('reset') },
      {
        label: state.translucent ? '恢复不透明' : '半透明显示 (55%)',
        click: () => finish('alpha')
      },
      { type: 'separator' },
      { label: '关闭贴图 (Esc)', click: () => finish('close') }
    ])
    menu.popup({
      window: win,
      callback: () => setTimeout(() => finish(null), 30)
    })
  })
})

ipcMain.on('pin:close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (win && !win.isDestroyed()) {
    win.close()
  }
})

// Guaranteed non-empty 16x16 brand fallback PNG in case disk icon paths fail
const FALLBACK_TRAY_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAOgSURBVDhPHZNbTJt1AEe/VxMpvUC/Xr7264V2pS20tLSUtpRegQJrCxTKgAnbZDKHzk03osbEC8aoWXSbE7OpMTNqlrksy54W45OJSpb4wIu6xOhMlD+yuJn5oJnJMePh93jOwy85kiRJUn7/y41IfWU9UDm66R9eFu3lQ8I3uCi8xf3Cm1sQbf17hbNvRjhS08KemNp0pWbWA6X5xgNWyh94qd5ZO46ndJi2wmO484/izO3DmZnHkZ5FTe7B1jOFEqtjiYxhCVcwh3Zjj03gzy/UpXD1qQ1P6XHc+QO4c/twZeZwJqdxJhuoyQa2xCTWaA1T5wimzmHMHUOYgoPIwTK2SGVD8pcPbbsewNlHcPVOo5aXsFePYM/OYYtXsYR2o8QbqH0HsUQatPoLGP1FWtuLD2TbUvvQQeHKzKPmFzCev0TrDYH1i3s4Tt7EOvQiwaVVip/+yOjZPygf/Z5IaY3WXYO0ePsx+YtC8hX2C0ffLNZzl/Fcu4vriSvYD6yhrHxD5oNbTG79TeHCt3SMvkG0+BHl2k0i6XfRt6Vpbc8Jyds3I+xzx/Gc3sIx+gnWuWMYC1OEp99k8sZ/jFz9C7XwKnJkFHPnBKHe98kOf4cS2ovBmxKSO1UXrulTBJZvY0svYdmzTPv8SWZO3iX9zFXcY5fpev4eavFpjO4sSnSJ3smfcSZeQO+OC0lN1oRv6BTds7dQk09iDpQJlJ5j7tn7xAoX8Bz5nMT5f7E1VjEOzCCH9hJcvL3zj1aNCsnWUxWe9DGy1R8IZM5h7qohJ8YJx96msnaH3Nf3cU+9jj5TwTC5iCX9Du7VLbSlWXSWiJBssXEhd1VIFi8yXPmJUOYMnv4V0meuM/nnffLvbeKYuII5dwLH6Fn85+/Q8vGXPKx2o7VFhaREK0LuGMDUOU6ydJHaoV+ovXWHgc9+JXj4NZTUK3hP/Ibzw39QLv2O7voGD137iiZnD1prWEjW8Mi2HBjA2J7D4MthDc+gppYwhatolDjNjii64BC6zAJNsSpNrgSa7mE0jhhapWtbsobLG7K/RKs3S4sng97Vi9YRR6v2oFXjaO3dNFvDNMkBNDsLojH40Jg60avxDckZH6ubgkO0eHIY3H3oXCm0jt4dQbO9G60SodnShcYc2oGajR00yyH0tjiyP1/fKVLtrjRkf2ndsCu7afBkhN6dFnp3UuidPUKnxoXOHhM6W1TolIjQKdFNvZpYl339Ozn/D3u4xbhEaiL1AAAAAElFTkSuQmCC'

// 1x1 transparent PNG for WeChat-style tray blink (off-frame)
const TRANSPARENT_TRAY_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

function resolveIconPath(filename) {
  const candidates = [
    path.join(__dirname, '../dist', filename),
    path.join(__dirname, '../public', filename),
    path.join(__dirname, '../build/icons', filename),
    path.join(process.resourcesPath || '', 'icons', filename)
  ]
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p
  }
  return ''
}

function getTrayImage() {
  const file = process.platform === 'win32' ? 'icon.ico' : 'tray.png'
  const p = resolveIconPath(file) || resolveIconPath('tray.png') || resolveIconPath('256x256.png')
  if (p) {
    const img = nativeImage.createFromPath(p)
    if (!img.isEmpty()) {
      return process.platform === 'win32' ? img : img.resize({ width: 22, height: 22 })
    }
  }
  return nativeImage.createFromDataURL(FALLBACK_TRAY_DATA_URL)
}

function createWindow() {
  const iconPath = resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png')

  mainWindow = new BrowserWindow({
    width: 1060,
    height: 700,
    minWidth: 820,
    minHeight: 560,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#F5F6F7',
    icon: iconPath || getTrayImage(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  const loadMainApp = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    if (isDev && process.env.VITE_DEV_SERVER_URL) {
      mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    } else if (isDev) {
      mainWindow.loadURL('http://localhost:5173')
    } else {
      mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
    }
  }
  loadMainApp()

  let autoRecoverTimestamps = []
  const triggerAutoRecover = (reasonLabel) => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    const now = Date.now()
    autoRecoverTimestamps = autoRecoverTimestamps.filter((t) => now - t < 30000)
    if (autoRecoverTimestamps.length >= 3) {
      logStartup(`[Main] Skip auto-recover (${reasonLabel}): too many retries in 30s`)
      return
    }
    autoRecoverTimestamps.push(now)
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        logStartup(`[Main] Auto-recovering main window (${reasonLabel})`)
        loadMainApp()
      }
    }, 600)
  }

  mainWindow.once('ready-to-show', () => {
    logStartup('[Main] ready-to-show fired, showing window')
    if (!mainWindow.isVisible()) mainWindow.show()
  })

  // Fallback for UOS/Linux window managers where ready-to-show can be delayed
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      logStartup('[Main] fallback timer showing window')
      mainWindow.show()
    }
  }, 1200)

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {})
    }
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isAllowedLocal =
      url.startsWith('file://') ||
      (isDev && /^http:\/\/(localhost|127\.0\.0\.1):5173(\/|$)/i.test(url))
    if (!isAllowedLocal) {
      event.preventDefault()
      if (/^https?:\/\//i.test(url)) {
        shell.openExternal(url).catch(() => {})
      }
    }
  })
  mainWindow.webContents.on('did-fail-load', (_event, code, desc, url, isMainFrame) => {
    logStartup(`[Main] did-fail-load: ${code} ${desc} (${url})`)
    if (isMainFrame && code !== -3) {
      triggerAutoRecover(`did-fail-load:${code}`)
    }
  })
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logStartup(`[Main] render-process-gone: ${JSON.stringify(details)}`)
    if (details?.reason !== 'clean-exit') {
      triggerAutoRecover(`render-process-gone:${details?.reason || 'unknown'}`)
    }
  })
  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (level >= 2) {
      logStartup(`[Renderer:${level}] ${message} (${sourceId}:${line})`)
    }
  })

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-change', true)
  })

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-change', false)
  })

  mainWindow.on('focus', () => {
    stopTrayFlash()
  appLogger.close()
  })

  mainWindow.on('close', (event) => {
    if (!isQuitting && desktopConfig.minimizeToTray) {
      event.preventDefault()
      mainWindow.hide()
    }
  })
}

function buildTrayContextMenu() {
  const template = []
  if (unreadItems.length > 0) {
    for (const item of unreadItems.slice(0, 5)) {
      const labelText = `${item.title} (${item.count}条): ${String(item.preview || '').slice(0, 18)}`
      template.push({
        label: labelText,
        click: () => {
          showMainWindow()
          if (item.sessionId) {
            mainWindow?.webContents.send('notify:open-session', item.sessionId)
          }
        }
      })
    }
    template.push({ type: 'separator' })
  }
  template.push({ label: '打开 内网Link', click: () => openTrayTarget() })
  template.push({ type: 'separator' })
  template.push({
    label: '退出 内网Link',
    click: () => {
      isQuitting = true
      app.quit()
    }
  })
  return Menu.buildFromTemplate(template)
}

function updateTrayAppearance() {
  if (!tray || tray.isDestroyed()) return
  const sig = JSON.stringify({ unreadTotal, unreadItems })
  if (sig === lastTraySignature) return
  lastTraySignature = sig

  if (unreadTotal > 0) {
    if (process.platform === 'win32') {
      // Suppress plain OS tooltip on Windows when custom rich popup is available
      tray.setToolTip('')
    } else {
      const lines = [`内网Link (${unreadTotal} 条未读消息)`]
      for (const item of unreadItems.slice(0, 4)) {
        lines.push(`${item.title} (${item.count}): ${String(item.preview || '').slice(0, 24)}`)
      }
      tray.setToolTip(lines.join('\n'))
    }
    if (trayPopupWindow && !trayPopupWindow.isDestroyed() && trayPopupWindow.isVisible()) {
      trayPopupWindow.webContents.send('tray-popup:data', {
        total: unreadTotal,
        items: unreadItems.slice(0, 5)
      })
    }
  } else {
    tray.setToolTip('内网Link (nvv-link)')
    hideTrayPopup()
  }
  tray.setContextMenu(buildTrayContextMenu())
}

function isPointInRect(pt, rect, pad = 4) {
  if (!pt || !rect) return false
  return (
    pt.x >= rect.x - pad &&
    pt.x <= rect.x + rect.width + pad &&
    pt.y >= rect.y - pad &&
    pt.y <= rect.y + rect.height + pad
  )
}

function stopTrayPopupWatch() {
  if (trayPopupWatchTimer) {
    clearInterval(trayPopupWatchTimer)
    trayPopupWatchTimer = null
  }
  if (trayPopupHideTimer) {
    clearTimeout(trayPopupHideTimer)
    trayPopupHideTimer = null
  }
}

function hideTrayPopup() {
  stopTrayPopupWatch()
  if (trayPopupWindow && !trayPopupWindow.isDestroyed() && trayPopupWindow.isVisible()) {
    trayPopupWindow.hide()
  }
}

function ensureTrayPopupWindow() {
  if (trayPopupWindow && !trayPopupWindow.isDestroyed()) return trayPopupWindow
  trayPopupWindow = new BrowserWindow({
    width: 288,
    height: 160,
    frame: false,
    transparent: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'trayPopupPreload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  trayPopupWindow.loadFile(path.join(__dirname, 'trayPopup.html'))
  trayPopupWindow.on('closed', () => {
    stopTrayPopupWatch()
    trayPopupWindow = null
  })
  return trayPopupWindow
}

function showTrayPopup(anchorBounds) {
  if (unreadTotal <= 0 || unreadItems.length === 0) return
  if (trayPopupHideTimer) {
    clearTimeout(trayPopupHideTimer)
    trayPopupHideTimer = null
  }
  const win = ensureTrayPopupWindow()
  const visibleItems = unreadItems.slice(0, 5)
  const popupWidth = 288
  const popupHeight = Math.min(340, 38 + visibleItems.length * 54 + 14)

  const trayBounds = anchorBounds && anchorBounds.width > 0 ? anchorBounds : (tray ? tray.getBounds() : null)
  const display = trayBounds
    ? screen.getDisplayNearestPoint({ x: trayBounds.x, y: trayBounds.y })
    : screen.getPrimaryDisplay()
  const wa = display.workArea

  let x = wa.x + wa.width - popupWidth - 12
  let y = wa.y + wa.height - popupHeight - 8
  if (trayBounds && trayBounds.width > 0) {
    x = Math.round(trayBounds.x + trayBounds.width / 2 - popupWidth / 2)
    // Place above taskbar if tray is near bottom, otherwise below
    if (trayBounds.y > wa.y + wa.height / 2) {
      y = Math.round(trayBounds.y - popupHeight - 4)
    } else {
      y = Math.round(trayBounds.y + trayBounds.height + 4)
    }
  }
  x = Math.max(wa.x + 6, Math.min(wa.x + wa.width - popupWidth - 6, x))
  y = Math.max(wa.y + 6, Math.min(wa.y + wa.height - popupHeight - 6, y))

  win.setBounds({ x, y, width: popupWidth, height: popupHeight })
  const sendPayload = () => {
    if (!win.isDestroyed()) {
      win.webContents.send('tray-popup:data', {
        total: unreadTotal,
        items: visibleItems
      })
    }
  }
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', sendPayload)
  } else {
    sendPayload()
  }
  if (!win.isVisible()) {
    win.showInactive()
  }

  if (!trayPopupWatchTimer) {
    trayPopupWatchTimer = setInterval(() => {
      if (!trayPopupWindow || trayPopupWindow.isDestroyed() || !trayPopupWindow.isVisible()) {
        stopTrayPopupWatch()
        return
      }
      const pt = screen.getCursorScreenPoint()
      const inPopup = isPointInRect(pt, trayPopupWindow.getBounds(), 6)
      const inTray = tray && !tray.isDestroyed() ? isPointInRect(pt, tray.getBounds(), 6) : false
      if (!inPopup && !inTray) {
        if (!trayPopupHideTimer) {
          trayPopupHideTimer = setTimeout(() => {
            hideTrayPopup()
          }, 220)
        }
      } else if (trayPopupHideTimer) {
        clearTimeout(trayPopupHideTimer)
        trayPopupHideTimer = null
      }
    }, 150)
  }
}

ipcMain.on('tray-popup:open-session', (_event, sessionId) => {
  hideTrayPopup()
  showMainWindow()
  if (sessionId) {
    safeSendToRenderer('notify:open-session', sessionId)
  }
})

ipcMain.on('tray-popup:ignore-all', () => {
  hideTrayPopup()
  safeSendToRenderer('tray:ignore-all')
})

ipcMain.on('tray-popup:close', () => {
  hideTrayPopup()
})

function openTrayTarget() {
  const targetSessionId = unreadItems[0]?.sessionId
  showMainWindow()
  if (targetSessionId) {
    safeSendToRenderer('notify:open-session', targetSessionId)
  }
}

function createTray() {
  if (tray && !tray.isDestroyed()) return
  const icon = getTrayImage()
  tray = new Tray(icon)
  lastTraySignature = ''
  updateTrayAppearance()
  tray.on('click', () => {
    hideTrayPopup()
    openTrayTarget()
  })
  tray.on('double-click', () => {
    hideTrayPopup()
    openTrayTarget()
  })
  tray.on('mouse-enter', (_event, bounds) => {
    if (unreadTotal > 0) showTrayPopup(bounds)
  })
  tray.on('mouse-move', (_event, bounds) => {
    if (unreadTotal > 0 && (!trayPopupWindow || trayPopupWindow.isDestroyed() || !trayPopupWindow.isVisible())) {
      showTrayPopup(bounds)
    }
  })
  tray.on('mouse-leave', () => {
    if (trayPopupHideTimer) clearTimeout(trayPopupHideTimer)
    trayPopupHideTimer = setTimeout(() => {
      if (!trayPopupWindow || trayPopupWindow.isDestroyed() || !trayPopupWindow.isVisible()) return
      const pt = screen.getCursorScreenPoint()
      if (!isPointInRect(pt, trayPopupWindow.getBounds(), 6)) {
        hideTrayPopup()
      }
    }, 240)
  })
  tray.on('right-click', () => {
    hideTrayPopup()
    // Prevent Linux/UOS DDE tray menu from auto-closing due to tray.setImage/setContextMenu updates
    trayMenuCooldownUntil = Date.now() + 6000
  })
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.getOpacity() < 1) {
    mainWindow.setIgnoreMouseEvents(false)
    mainWindow.setOpacity(1)
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
  stopTrayFlash()
  appLogger.close()
}

const shakingWindows = new WeakSet()
function shakeTargetWindow(targetWin) {
  const win = targetWin || mainWindow
  if (!win || win.isDestroyed() || shakingWindows.has(win)) return
  if (win === mainWindow) {
    showMainWindow()
  } else {
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }
  if (win.isMaximized()) return
  shakingWindows.add(win)
  const [origX, origY] = win.getPosition()
  const offsets = [
    [-16, -8],
    [16, 8],
    [-14, 7],
    [14, -7],
    [-12, -5],
    [12, 5],
    [-9, 4],
    [9, -4],
    [-6, 3],
    [6, -3],
    [-4, 2],
    [4, -2],
    [-2, 1],
    [2, -1],
    [0, 0]
  ]
  offsets.forEach(([dx, dy], idx) => {
    setTimeout(() => {
      if (win && !win.isDestroyed() && !win.isMaximized()) {
        win.setPosition(origX + dx, origY + dy)
      }
      if (idx === offsets.length - 1) {
        shakingWindows.delete(win)
      }
    }, idx * 28)
  })
}

function shakeMainWindow() {
  shakeTargetWindow(mainWindow)
}

let cachedTrayIcon = null
let cachedBlankTrayIcon = null

function getCachedTrayIcon() {
  if (!cachedTrayIcon) cachedTrayIcon = getTrayImage()
  return cachedTrayIcon
}

function getCachedBlankTrayIcon() {
  if (!cachedBlankTrayIcon) {
    cachedBlankTrayIcon = nativeImage.createFromDataURL(TRANSPARENT_TRAY_DATA_URL).resize({ width: 22, height: 22 })
  }
  return cachedBlankTrayIcon
}

function startTrayFlash() {
  createTray()
  if (!tray || tray.isDestroyed() || flashTimer || !desktopConfig.enableTrayFlash) return
  const normalIcon = getCachedTrayIcon()
  const blankIcon = getCachedBlankTrayIcon()
  let toggle = false
  flashTimer = setInterval(() => {
    toggle = !toggle
    if (!tray || tray.isDestroyed()) return
    if (Date.now() < trayMenuCooldownUntil) return
    tray.setImage(toggle ? blankIcon : normalIcon)
  }, 450)
}

function stopTrayFlash() {
  if (flashTimer) {
    clearInterval(flashTimer)
    flashTimer = null
    if (tray && !tray.isDestroyed()) {
      tray.setImage(getCachedTrayIcon())
    }
  }
}

async function startEmbeddedServer(port) {
  if (embeddedServer) return getEmbeddedServerStatus()
  const targetPort = Number(port || desktopConfig.serverPort || 3001)
  try {
    lastServerError = ''
    embeddedServer = await startImServer({
      port: targetPort,
      host: desktopConfig.bindInterface || '0.0.0.0',
      dataDir: getServerDataDir(),
      webDir: path.join(__dirname, '../dist')
    })
    return getEmbeddedServerStatus()
  } catch (err) {
    lastServerError = err.message || String(err)
    embeddedServer = null
    return getEmbeddedServerStatus()
  }
}

async function stopEmbeddedServer() {
  if (embeddedServer) {
    try {
      await embeddedServer.stop()
    } catch {
      // ignore
    }
    embeddedServer = null
  }
  return getEmbeddedServerStatus()
}

function getEmbeddedServerStatus() {
  if (embeddedServer) {
    return { ...embeddedServer.getStatus(), error: '' }
  }
  return {
    running: false,
    port: desktopConfig.serverPort,
    dataDir: getServerDataDir(),
    ips: getLocalIPv4List(),
    onlineUsers: 0,
    error: lastServerError
  }
}

function getMergedPeersList() {
  const lanList = lanP2p.getPeersList()
  const lanIps = new Set(lanList.map((p) => p.ip).filter(Boolean))
  const ipmsgList = ipmsgCompat.getPeersList().filter((p) => !lanIps.has(p.ip))
  return [...lanList, ...ipmsgList]
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  logStartup('[Main] Another instance holds single-instance lock, quitting.')
  app.quit()
} else {
  app.on('second-instance', () => {
    logStartup('[Main] second-instance received, showing main window')
    showMainWindow()
  })

  app.whenReady().then(async () => {
    logStartup('[Main] app.whenReady fired')
    protocol.handle('nvv-media', (request) => {
      const filePath = chatStorageV2.resolveMediaFilePath(request.url, getChatStoreScanDirs())
      if (!filePath) {
        return new Response('Media not found', { status: 404 })
      }
      return net.fetch(pathToFileURL(filePath).toString())
    })
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.nvv.link')
    }
    loadDesktopConfig()
    appLogger.init(path.join(app.getPath('userData'), 'logs'))

    // Create window and tray immediately so UOS never appears unresponsive
    createWindow()
    try {
      createTray()
    } catch (err) {
      logStartup(`[Tray] createTray warning: ${err.message}`)
    }
    registerGlobalHotkeys()
  if (remoteHostBarWindow && !remoteHostBarWindow.isDestroyed() && !remoteHostBarWindow.webContents.isLoading()) {
    remoteHostBarState.language = desktopConfig.language || 'zh-CN'
    remoteHostBarWindow.webContents.send('remote-host-bar:state', remoteHostBarState)
  }

    const currentAppVer = app.getVersion()
    if (desktopConfig.lastSeenWhatsNewVersion !== currentAppVer) {
      setTimeout(() => {
        if (!isQuitting) {
          openWhatsNewWindow(currentAppVer)
        }
      }, 700)
    }

    // Always start Serverless LAN P2P Discovery & Messaging automatically
    function emitMergedPeers() {
      safeSendToRenderer('lan:peers-update', getMergedPeersList())
    }

    lanP2p
      .start({
        selfUser: desktopConfig.lastUserProfile || undefined,
        config: {
          bindInterface: desktopConfig.bindInterface,
          port: desktopConfig.serverPort,
          whitelistSubnets: desktopConfig.whitelistSubnets,
          autoAcceptFiles: desktopConfig.autoAcceptFiles,
          autoAcceptMaxMB: desktopConfig.autoAcceptMaxMB,
          blockDangerousAutoAccept: desktopConfig.blockDangerousAutoAccept,
          autoSaveDir: desktopConfig.autoSaveDir,
          groupFilesIndexPath: path.join(app.getPath('userData'), 'group-files.json')
        },
        onPeersChange: () => emitMergedPeers(),
        onIncomingEvent: (eventPayload) => {
          if (eventPayload?.type === 'message:new' && eventPayload.data && typeof eventPayload.data === 'object') {
            chatStorageV2.externalizeMessageMediaInPlace(eventPayload.data, getChatStoreScanDirs())
          }
          safeSendToRenderer('lan:incoming-event', eventPayload)
        }
      })
      .catch((err) => logStartup(`[LAN-P2P] Startup error: ${err.message}`))

    ipmsgCompat
      .start({
        selfUser: desktopConfig.lastUserProfile || undefined,
        config: {
          enabled: desktopConfig.ipmsg2425Enabled !== false,
          port: Number(desktopConfig.ipmsgPort) || 2425,
          whitelistSubnets: desktopConfig.whitelistSubnets,
          autoAcceptFiles: desktopConfig.autoAcceptFiles,
          autoAcceptMaxMB: desktopConfig.autoAcceptMaxMB,
          blockDangerousAutoAccept: desktopConfig.blockDangerousAutoAccept,
          autoSaveDir: desktopConfig.autoSaveDir,
          groupFilesIndexPath: path.join(app.getPath('userData'), 'group-files.json')
        },
        onPeersChange: () => emitMergedPeers(),
        onIncomingMessage: (msg) => {
          safeSendToRenderer('lan:incoming-event', { type: 'message:new', data: msg })
        },
        onNvvPeerHint: (peerIp, pkt) => {
          if (pkt?.isNvv) {
            lanP2p.probePeerIp(peerIp).catch(() => {})
          }
          lanP2p.sweepSubnetForIp(peerIp)
        }
      })
      .then(async (res) => {
        if (desktopConfig.ipmsg2425Enabled !== false && res && !res.running) {
          const port = Number(desktopConfig.ipmsgPort) || 2425
          const occupant = await inspectPortOccupant(port)
          const notifyConflict = () => {
            safeSendToRenderer('compat:port-conflict', {
              port,
              error: res.error || '',
              occupantInfo: occupant
            })
          }
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.webContents.isLoading()) {
              mainWindow.webContents.once('did-finish-load', notifyConflict)
            } else {
              notifyConflict()
            }
          }
        }
      })
      .catch((err) => logStartup(`[IPMsg-2425] Startup error: ${err.message}`))

    if (desktopConfig.autoStartServer) {
      startEmbeddedServer(desktopConfig.serverPort).catch((err) =>
        logStartup(`[Server] Startup error: ${err.message}`)
      )
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      } else {
        showMainWindow()
      }
    })
  })
}

process.on('SIGTERM', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.close()
  }
  if (supportWindow && !supportWindow.isDestroyed()) {
    supportWindow.close()
  }
  if (whatsNewWindow && !whatsNewWindow.isDestroyed()) {
    whatsNewWindow.close()
  }
  if (cropWindow && !cropWindow.isDestroyed()) {
    cropWindow.close()
  }
  for (const pw of [...pinWindows]) {
    if (!pw.isDestroyed()) pw.close()
  }
  for (const cw of chatPopoutWindows.values()) {
    if (cw && !cw.isDestroyed()) cw.destroy()
  }
  chatPopoutWindows.clear()
  popoutInitStates.clear()
  pinWindows.clear()
  if (latestChatStoreSnapshot) {
    saveChatStoreSync(latestChatStoreSnapshot)
  }
  app.quit()
})

let cleanupDone = false
app.on('before-quit', async (event) => {
  isQuitting = true
  hideRemoteHostBar()
  remoteControl.stopInputHelper()
  if (cleanupDone) return
  event.preventDefault()
  cleanupDone = true
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.close()
  }
  if (supportWindow && !supportWindow.isDestroyed()) {
    supportWindow.close()
  }
  if (whatsNewWindow && !whatsNewWindow.isDestroyed()) {
    whatsNewWindow.close()
  }
  if (cropWindow && !cropWindow.isDestroyed()) {
    cropWindow.close()
  }
  for (const pw of [...pinWindows]) {
    if (!pw.isDestroyed()) pw.close()
  }
  for (const cw of chatPopoutWindows.values()) {
    if (cw && !cw.isDestroyed()) cw.destroy()
  }
  chatPopoutWindows.clear()
  popoutInitStates.clear()
  pinWindows.clear()
  if (latestChatStoreSnapshot) {
    saveChatStoreSync(latestChatStoreSnapshot)
  }
  stopTrayFlash()
  appLogger.close()
  globalShortcut.unregisterAll()
  try {
    await Promise.allSettled([ipmsgCompat.stop(), lanP2p.stop(), stopEmbeddedServer()])
  } catch {
    // ignore
  }
  app.exit(0)
})

// Window IPC
ipcMain.on('window:minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
  if (win === mainWindow) {
    createTray()
  }
  win?.minimize()
})
ipcMain.on('window:toggle-maximize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
  if (!win || win.isDestroyed()) return
  if (win.isMaximized()) win.unmaximize()
  else win.maximize()
})
ipcMain.on('window:close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
  if (win && win !== mainWindow) {
    if (!win.isDestroyed()) win.close()
    return
  }
  if (desktopConfig.minimizeToTray) mainWindow?.hide()
  else {
    isQuitting = true
    app.quit()
  }
})
ipcMain.on('window:quit', () => {
  isQuitting = true
  app.quit()
})
ipcMain.on('window:shake', (event, sessionId) => {
  if (desktopConfig.enableWindowShake !== false) {
    const sid = typeof sessionId === 'string' ? sessionId.trim() : ''
    const popout = sid ? chatPopoutWindows.get(sid) : null
    const target =
      popout && !popout.isDestroyed()
        ? popout
        : BrowserWindow.fromWebContents(event.sender) || mainWindow
    shakeTargetWindow(target)
  }
})
ipcMain.on('window:screen-crack', (_event, text) => {
  showScreenCrackOverlay(text)
})
ipcMain.handle('window:is-maximized', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
  return win?.isMaximized() || false
})
ipcMain.on('window:expand-right', (_event, deltaWidth) => {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized()) return
  const delta = Number(deltaWidth) || 0
  if (!delta) return
  const bounds = mainWindow.getBounds()
  const display = screen.getDisplayMatching(bounds)
  const maxW = display.workAreaSize.width
  const nextW = Math.max(820, Math.min(maxW, bounds.width + delta))
  const nextX = bounds.x + nextW > display.workArea.x + maxW ? Math.max(display.workArea.x, display.workArea.x + maxW - nextW) : bounds.x
  mainWindow.setBounds({ x: nextX, y: bounds.y, width: nextW, height: bounds.height })
})

// Tray & Notification IPC
ipcMain.on('tray:set-unread', (_event, payload) => {
  if (typeof payload === 'number') {
    unreadTotal = Number(payload) || 0
    unreadItems = []
  } else {
    unreadTotal = Number(payload?.count) || 0
    unreadItems = Array.isArray(payload?.items) ? payload.items : []
  }
  updateTrayAppearance()
  if (process.platform === 'linux' || process.platform === 'darwin') {
    app.setBadgeCount(unreadTotal)
  }
  if (unreadTotal > 0 && mainWindow && (!mainWindow.isFocused() || !mainWindow.isVisible())) {
    startTrayFlash()
  } else if (unreadTotal === 0) {
    stopTrayFlash()
  appLogger.close()
  }
})

ipcMain.on('notify:show', (_event, payload) => {
  if (!desktopConfig.enableNotifications || !Notification.isSupported()) return
  const notification = new Notification({
    title: payload?.title || '新内网消息',
    body: payload?.body || '',
    icon: resolveIconPath('256x256.png')
  })
  notification.on('click', () => {
    showMainWindow()
    if (payload?.sessionId) {
      mainWindow?.webContents.send('notify:open-session', payload.sessionId)
    }
  })
  notification.show()
})

// Desktop Config & System IPC
ipcMain.handle('desktop:get-config', () => ({ ...desktopConfig }))
ipcMain.handle('desktop:save-config', (_event, next) => saveDesktopConfig(next))
ipcMain.handle('desktop:list-chat-files', () =>
  chatStorageV2.listAllChatFiles({
    primaryDir: getChatStoreDir(),
    fallbackDir: app.getPath('userData'),
    scanDirs: getChatStoreScanDirs()
  })
)
ipcMain.handle('desktop:load-chat-store', () => {
  const v2 = chatStorageV2.exportFullChatStoreV2({
    primaryDir: getChatStoreDir(),
    fallbackDir: app.getPath('userData'),
    hydrateMedia: false
  })
  return v2 || loadChatStoreSync()
})
ipcMain.handle('desktop:load-chat-store-v2', () =>
  chatStorageV2.loadChatStoreV2({
    primaryDir: getChatStoreDir(),
    fallbackDir: app.getPath('userData'),
    scanDirs: getChatStoreScanDirs(),
    loadLegacyFn: loadChatStoreSync,
    tailLimit: 60
  })
)
ipcMain.handle('desktop:persist-chat-delta', (_event, delta) => {
  const diag = chatStorageV2.applyPersistDelta({
    primaryDir: getChatStoreDir(),
    fallbackDir: app.getPath('userData'),
    delta: delta || {}
  })
  lastSaveDiag = diag
  return diag
})
ipcMain.handle('desktop:load-session-messages', (_event, { sessionId = '', loadedCount = 0, limit = 80 } = {}) =>
  chatStorageV2.loadSessionOlderMessages({
    primaryDir: getChatStoreDir(),
    fallbackDir: app.getPath('userData'),
    sessionId,
    loadedCount,
    limit
  })
)
ipcMain.handle('desktop:externalize-media', (_event, dataUrl) =>
  chatStorageV2.externalizeDataUrl(dataUrl, getChatStoreScanDirs())
)
ipcMain.handle('desktop:export-chat-store', () =>
  chatStorageV2.exportFullChatStoreV2({
    primaryDir: getChatStoreDir(),
    fallbackDir: app.getPath('userData'),
    hydrateMedia: true
  })
)
ipcMain.handle('desktop:save-chat-store', (_event, snapshot) => saveChatStoreSync(snapshot))
ipcMain.handle('desktop:get-chat-store-status', () => getChatStoreDiag())
ipcMain.handle('clipboard:read-file-paths', () => {
  const foundPaths = new Set()
  const addFileUriList = (raw) => {
    if (!raw) return
    for (const line of String(raw).split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed === 'copy' || trimmed === 'cut') continue
      if (trimmed.startsWith('file://')) {
        try {
          const u = new URL(trimmed)
          let p = decodeURIComponent(u.pathname)
          if (process.platform === 'win32' && /^\/[a-zA-Z]:/.test(p)) {
            p = p.slice(1)
          }
          if (p) foundPaths.add(path.normalize(p))
        } catch {
          // ignore malformed URI
        }
      }
    }
  }

  try {
    if (process.platform === 'win32') {
      const buf = clipboard.readBuffer('FileNameW')
      if (buf && buf.length >= 2) {
        const str = buf.toString('ucs2').replace(/\0.*$/, '').trim()
        if (str) foundPaths.add(path.normalize(str))
      }
    } else {
      addFileUriList(clipboard.read('x-special/gnome-copied-files'))
    }
    addFileUriList(clipboard.read('text/uri-list'))
  } catch {
    // ignore clipboard read errors
  }

  const results = []
  for (const p of foundPaths) {
    try {
      if (fs.existsSync(p)) {
        const stat = fs.statSync(p)
        if (stat.isFile()) {
          results.push({ path: p, name: path.basename(p), size: stat.size, isDirectory: false })
        } else if (stat.isDirectory()) {
          results.push({ path: p, name: path.basename(p), size: 0, isDirectory: true })
        }
      }
    } catch {
      // ignore inaccessible file
    }
  }
  return results
})

const MAX_FOLDER_FILES = 500
const SKIP_FOLDER_ENTRY_NAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini'])

function collectFilesInFolder(folderPath, maxFiles = MAX_FOLDER_FILES) {
  const rootName = path.basename(folderPath) || 'folder'
  const files = []
  let totalSize = 0
  let truncated = false

  function walk(currentDir, relSegments) {
    if (files.length >= maxFiles) {
      truncated = true
      return
    }
    let entries = []
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (files.length >= maxFiles) {
        truncated = true
        return
      }
      if (!entry?.name || SKIP_FOLDER_ENTRY_NAMES.has(entry.name.toLowerCase())) continue
      const fullPath = path.join(currentDir, entry.name)
      const nextSegments = [...relSegments, entry.name]
      try {
        if (entry.isSymbolicLink()) continue
        if (entry.isDirectory()) {
          walk(fullPath, nextSegments)
        } else if (entry.isFile()) {
          const st = fs.statSync(fullPath)
          files.push({
            filePath: fullPath,
            fileName: entry.name,
            fileSize: st.size || 0,
            relativePath: nextSegments.join('/')
          })
          totalSize += st.size || 0
        }
      } catch {
        // ignore unreadable entries
      }
    }
  }

  walk(folderPath, [rootName])
  return { folderName: rootName, folderPath, files, totalSize, truncated }
}

ipcMain.handle('desktop:select-folder', async () => {
  const res = await dialog.showOpenDialog(mainWindow || undefined, {
    title: '选择要发送的文件夹',
    properties: ['openDirectory']
  })
  if (res.canceled || !res.filePaths?.length) {
    return { canceled: true }
  }
  return { canceled: false, ...collectFilesInFolder(res.filePaths[0]) }
})

ipcMain.handle('desktop:inspect-paths', (_event, paths = []) => {
  const items = Array.isArray(paths) ? paths : []
  const files = []
  const folders = []
  for (const rawPath of items) {
    if (!rawPath || typeof rawPath !== 'string' || rawPath.includes('\0')) continue
    const resolved = path.resolve(rawPath)
    try {
      if (!fs.existsSync(resolved)) continue
      const st = fs.statSync(resolved)
      if (st.isDirectory()) {
        folders.push(collectFilesInFolder(resolved))
      } else if (st.isFile()) {
        files.push({ filePath: resolved, fileName: path.basename(resolved), fileSize: st.size || 0 })
      }
    } catch {
      // ignore inaccessible path
    }
  }
  return { files, folders }
})

ipcMain.handle('clipboard:write-file-path', (_event, filePath) => {
  if (!filePath || typeof filePath !== 'string' || filePath.includes('\0')) return { ok: false }
  const resolved = path.resolve(filePath)
  try {
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      return { ok: false }
    }
    const fileUrl =
      process.platform === 'win32'
        ? `file:///${resolved.replace(/\\/g, '/')}`
        : `file://${resolved}`
    const encodedUrl = encodeURI(fileUrl)
    if (process.platform === 'win32') {
      clipboard.writeBuffer('FileNameW', Buffer.from(`${resolved}\0`, 'ucs2'))
    } else {
      clipboard.writeBuffer('x-special/gnome-copied-files', Buffer.from(`copy\n${encodedUrl}`, 'utf8'))
      clipboard.writeBuffer('text/uri-list', Buffer.from(`${encodedUrl}\r\n`, 'utf8'))
    }
    return { ok: true }
  } catch {
    return { ok: false }
  }
})

ipcMain.handle('clipboard:write-image', (_event, { dataUrl = '', filePath = '' } = {}) => {
  try {
    let img = null
    if (dataUrl && typeof dataUrl === 'string') {
      if (chatStorageV2.isMediaUrl(dataUrl)) {
        const mediaPath = chatStorageV2.resolveMediaFilePath(dataUrl, getChatStoreScanDirs())
        if (mediaPath) img = nativeImage.createFromPath(mediaPath)
      } else if (dataUrl.startsWith('data:image/')) {
        img = nativeImage.createFromDataURL(dataUrl)
      }
    }
    if ((!img || img.isEmpty()) && filePath && typeof filePath === 'string' && !filePath.includes('\0')) {
      const resolved = path.resolve(filePath)
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        img = nativeImage.createFromPath(resolved)
      }
    }
    if (!img || img.isEmpty()) {
      return { ok: false }
    }
    clipboard.writeImage(img)
    return { ok: true }
  } catch {
    return { ok: false }
  }
})
ipcMain.handle('desktop:get-info', () => ({
  platform: process.platform,
  arch: process.arch,
  version: app.getVersion(),
  userDataDir: app.getPath('userData'),
  serverDataDir: getServerDataDir(),
  localIps: getLocalIPv4List(),
  nics: getNetworkInterfacesList()
}))
ipcMain.handle('desktop:capture-screen', (event, opts) => {
  screenshotPasteToDraftOnConfirm = false
  screenshotTargetWebContents = event.sender
  return captureAndSendScreenshot(opts)
})
ipcMain.handle('desktop:select-save-dir', async () => {
  const res = await dialog.showOpenDialog(mainWindow || undefined, {
    title: '选择文件自动保存目录',
    defaultPath: desktopConfig.autoSaveDir || getDefaultSaveDir(),
    properties: ['openDirectory', 'createDirectory']
  })
  if (res.canceled || !res.filePaths?.length) {
    return { canceled: true }
  }
  return { canceled: false, path: res.filePaths[0] }
})
ipcMain.handle('desktop:select-chat-store-dir', async () => {
  const res = await dialog.showOpenDialog(mainWindow || undefined, {
    title: '选择聊天记录持久化目录',
    defaultPath: getChatStoreDir(),
    properties: ['openDirectory', 'createDirectory']
  })
  if (res.canceled || !res.filePaths?.length) {
    return { canceled: true }
  }
  return { canceled: false, path: res.filePaths[0] }
})
ipcMain.handle('desktop:save-file-as', async (_event, { sourcePath = '', fileName = 'file.bin', dataUrl = '' } = {}) => {
  const cleanName = path.basename(String(fileName || 'file.bin')).replace(/[\\/:*?"<>|]/g, '_') || 'file.bin'
  const res = await dialog.showSaveDialog(mainWindow || undefined, {
    title: '文件另存为',
    defaultPath: path.join(desktopConfig.autoSaveDir || getDefaultSaveDir(), cleanName)
  })
  if (res.canceled || !res.filePath) {
    return { canceled: true }
  }
  try {
    if (sourcePath && typeof sourcePath === 'string' && !sourcePath.includes('\0') && fs.existsSync(sourcePath)) {
      fs.copyFileSync(sourcePath, res.filePath)
      return { ok: true, savedPath: res.filePath }
    }
    if (dataUrl && typeof dataUrl === 'string') {
      if (chatStorageV2.isMediaUrl(dataUrl)) {
        const mediaPath = chatStorageV2.resolveMediaFilePath(dataUrl, getChatStoreScanDirs())
        if (mediaPath && fs.existsSync(mediaPath)) {
          fs.copyFileSync(mediaPath, res.filePath)
          return { ok: true, savedPath: res.filePath }
        }
      }
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
      if (match) {
        fs.writeFileSync(res.filePath, Buffer.from(match[2], 'base64'))
        return { ok: true, savedPath: res.filePath }
      }
    }
    return { ok: false, error: '源文件不存在或暂不可用' }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
const DANGEROUS_EXEC_EXT_RE = /\.(exe|msi|bat|cmd|vbs|vbe|js|jse|wsf|wsh|ps1|psm1|sh|appimage|deb|rpm|dmg|com|scr|pif)$/i

ipcMain.handle('shell:open-file', async (_event, targetPath) => {
  if (!targetPath || typeof targetPath !== 'string' || targetPath.includes('\0')) {
    return { ok: false, error: '无效路径' }
  }
  const resolved = path.resolve(targetPath)
  try {
    if (!fs.existsSync(resolved)) {
      return { ok: false, error: '文件不存在' }
    }
    if (DANGEROUS_EXEC_EXT_RE.test(resolved)) {
      shell.showItemInFolder(resolved)
      return { ok: true, revealedOnly: true, message: '出于安全考虑，已为您打开可执行文件所在目录' }
    }
    const errMsg = await shell.openPath(resolved)
    return errMsg ? { ok: false, error: errMsg } : { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
ipcMain.handle('shell:open-path', async (_event, targetPath) => {
  if (!targetPath || typeof targetPath !== 'string' || targetPath.includes('\0')) {
    return { ok: false, error: '无效路径' }
  }
  const resolved = path.resolve(targetPath)
  try {
    if (!fs.existsSync(resolved)) {
      if (resolved === path.resolve(desktopConfig.autoSaveDir || '')) {
        fs.mkdirSync(resolved, { recursive: true })
      } else {
        return { ok: false, error: '文件或目录不存在' }
      }
    }
    const stat = fs.statSync(resolved)
    if (stat.isDirectory()) {
      const errMsg = await shell.openPath(resolved)
      return errMsg ? { ok: false, error: errMsg } : { ok: true }
    } else {
      shell.showItemInFolder(resolved)
      return { ok: true }
    }
  } catch (err) {
    console.warn('[Shell] open-path warning:', err.message)
    return { ok: false, error: err.message }
  }
})

// Serverless LAN P2P & IPMsg-2425 IPC
ipcMain.handle('window:open-image', (_event, payload) => {
  openStandaloneImageWindow(payload)
  return { ok: true }
})
ipcMain.handle('image-preview:copy', (_event, item = {}) => {
  try {
    let img = null
    const localFile = resolveImageItemLocalFile(item)
    if (localFile) {
      img = nativeImage.createFromPath(localFile)
    } else if (item.url && String(item.url).startsWith('data:image/')) {
      img = nativeImage.createFromDataURL(item.url)
    }
    if (!img || img.isEmpty()) return { ok: false }
    clipboard.writeImage(img)
    return { ok: true }
  } catch {
    return { ok: false }
  }
})
ipcMain.handle('image-preview:save-as', async (_event, item = {}) => {
  const cleanName =
    path.basename(String(item.fileName || `image-${Date.now()}.png`)).replace(/[\\/:*?"<>|]/g, '_') || 'image.png'
  const res = await dialog.showSaveDialog(imagePreviewWindow || undefined, {
    title: '另存为',
    defaultPath: path.join(desktopConfig.autoSaveDir || getDefaultSaveDir(), cleanName),
    filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }]
  })
  if (res.canceled || !res.filePath) return { canceled: true }
  try {
    const localFile = resolveImageItemLocalFile(item)
    if (localFile && fs.existsSync(localFile)) {
      fs.copyFileSync(localFile, res.filePath)
      return { ok: true, savedPath: res.filePath }
    }
    if (item.url && String(item.url).startsWith('data:')) {
      const match = String(item.url).match(/^data:([^;]+);base64,(.+)$/)
      if (match) {
        fs.writeFileSync(res.filePath, Buffer.from(match[2], 'base64'))
        return { ok: true, savedPath: res.filePath }
      }
    }
    return { ok: false, error: '无法读取图片内容' }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
ipcMain.handle('image-preview:open-folder', (_event, item = {}) => {
  const localFile = resolveImageItemLocalFile(item)
  if (!localFile || !fs.existsSync(localFile)) {
    return { ok: false, error: '当前图片暂无本地磁盘路径' }
  }
  shell.showItemInFolder(path.resolve(localFile))
  return { ok: true }
})
ipcMain.on('image-preview:forward', (_event, item = {}) => {
  showMainWindow()
  safeSendToRenderer('image-preview:action', { type: 'forward', item })
})
ipcMain.on('image-preview:add-sticker', (_event, item = {}) => {
  safeSendToRenderer('image-preview:action', { type: 'addSticker', item })
})
ipcMain.handle('image-preview:context-menu', (event, item = {}) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win || win.isDestroyed()) return null
  const hasLocal = Boolean(resolveImageItemLocalFile(item))
  return new Promise((resolve) => {
    let settled = false
    const finish = (val) => {
      if (settled) return
      settled = true
      resolve(val)
    }
    const menu = Menu.buildFromTemplate([
      { label: '复制', click: () => finish('copy') },
      { label: '转发', click: () => finish('forward') },
      { label: '添加表情', click: () => finish('sticker') },
      { type: 'separator' },
      { label: '另存为...', click: () => finish('save') },
      { label: '打开文件路径', enabled: hasLocal, click: () => finish('folder') }
    ])
    menu.popup({
      window: win,
      callback: () => setTimeout(() => finish(null), 30)
    })
  })
})
ipcMain.handle('window:open-support', (_event, tab) => openSupportWindow(tab))
ipcMain.handle('window:close-support', () => {
  if (supportWindow && !supportWindow.isDestroyed()) {
    supportWindow.close()
  }
  return { ok: true }
})
ipcMain.handle('window:open-chat-files', () => openChatFilesWindow())

// Efficiency Tools / Plugin System IPC
function getUserPluginsDir() {
  const dir = path.join(app.getPath('userData'), 'plugins')
  try {
    fs.mkdirSync(dir, { recursive: true })
  } catch {
    // ignore
  }
  return dir
}

function getExtraPluginsDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'plugins') : path.join(__dirname, '../plugins')
}

function readPluginManifestFromDir(pluginDir, sourceType = 'user') {
  try {
    const manifestPath = resolveSafeChildPath(pluginDir, 'manifest.json')
    if (!fs.existsSync(manifestPath)) return null
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    if (!raw || typeof raw !== 'object') return null
    const folderName = path.basename(pluginDir)
    const id = sanitizeFilename(String(raw.id || folderName).trim(), folderName)
    const name = String(raw.name || folderName).trim()
    const entryRel = String(raw.entry || 'index.html').trim() || 'index.html'
    const entryPath = resolveSafeChildPath(pluginDir, entryRel)
    if (!fs.existsSync(entryPath)) return null

    let icon = String(raw.icon || '🧩').trim()
    let iconType = 'emoji'
    if (icon && (icon.includes('.') || icon.includes('/')) && !icon.startsWith('http')) {
      try {
        const iconPath = resolveSafeChildPath(pluginDir, icon)
        if (fs.existsSync(iconPath)) {
          icon = pathToFileURL(iconPath).href
          iconType = 'image'
        }
      } catch {
        icon = '🧩'
      }
    }

    return {
      id,
      name,
      description: String(raw.description || '').trim() || '本地扩展效率工具插件',
      category: String(raw.category || '日常办公').trim() || '日常办公',
      version: String(raw.version || '1.0.0').trim(),
      author: String(raw.author || '').trim(),
      icon,
      iconType,
      entryUrl: pathToFileURL(entryPath).href,
      sourceDir: pluginDir,
      sourceType,
      isExternal: true
    }
  } catch {
    return null
  }
}

function scanPluginsDirectory(rootDir, sourceType, pluginMap) {
  if (!rootDir || !fs.existsSync(rootDir)) return
  try {
    const entries = fs.readdirSync(rootDir, { withFileTypes: true })
    for (const ent of entries) {
      if (!ent.isDirectory()) continue
      const pluginDir = path.join(rootDir, ent.name)
      const item = readPluginManifestFromDir(pluginDir, sourceType)
      if (item) {
        pluginMap.set(item.id, item)
      }
    }
  } catch {
    // ignore
  }
}

ipcMain.handle('tools:list-plugins', () => {
  const userDir = getUserPluginsDir()
  const extraDir = getExtraPluginsDir()
  const pluginMap = new Map()
  scanPluginsDirectory(extraDir, 'bundled', pluginMap)
  scanPluginsDirectory(userDir, 'user', pluginMap)
  return {
    ok: true,
    pluginsDir: userDir,
    extraPluginsDir: extraDir,
    plugins: Array.from(pluginMap.values())
  }
})

ipcMain.handle('tools:open-plugins-dir', async () => {
  const userDir = getUserPluginsDir()
  await shell.openPath(userDir)
  return { ok: true, pluginsDir: userDir }
})

ipcMain.handle('tools:import-plugin', async () => {
  const res = await dialog.showOpenDialog(mainWindow || undefined, {
    title: '选择效率工具插件目录（需包含 manifest.json）',
    properties: ['openDirectory']
  })
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { canceled: true }
  }
  const srcDir = res.filePaths[0]
  const parsed = readPluginManifestFromDir(srcDir, 'user')
  if (!parsed) {
    return { ok: false, error: '所选目录缺少有效的 manifest.json 或入口 HTML 文件' }
  }
  const userDir = getUserPluginsDir()
  const targetDir = resolveSafeChildPath(userDir, parsed.id)
  try {
    if (path.resolve(srcDir) !== path.resolve(targetDir)) {
      fs.cpSync(srcDir, targetDir, { recursive: true, force: true })
    }
    const installed = readPluginManifestFromDir(targetDir, 'user')
    return { ok: true, plugin: installed }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})
ipcMain.handle('window:close-chat-files', () => {
  if (chatFilesWindow && !chatFilesWindow.isDestroyed()) {
    chatFilesWindow.close()
  }
  return { ok: true }
})
ipcMain.handle('window:minimize-chat-files', () => {
  if (chatFilesWindow && !chatFilesWindow.isDestroyed()) {
    chatFilesWindow.minimize()
  }
  return { ok: true }
})
ipcMain.handle('window:toggle-max-chat-files', () => {
  if (chatFilesWindow && !chatFilesWindow.isDestroyed()) {
    if (chatFilesWindow.isMaximized()) {
      chatFilesWindow.unmaximize()
    } else {
      chatFilesWindow.maximize()
    }
  }
  return { ok: true }
})
ipcMain.handle('remote:get-sources', () => remoteControl.getDesktopScreenSources())
ipcMain.handle('remote:start-control', () => remoteControl.startInputHelper())
ipcMain.handle('remote:stop-control', () => remoteControl.stopInputHelper())
ipcMain.on('remote:inject-input', (_event, evt) => remoteControl.injectRemoteInput(evt))

let remoteHostBarExpandedW = 680
let remoteHostBarExpandedH = 62

function positionRemoteHostBar(expanded, sendState = true) {
  if (!remoteHostBarWindow || remoteHostBarWindow.isDestroyed()) return
  const primary = screen.getPrimaryDisplay()
  const b = primary.bounds
  const w = expanded ? Math.min(remoteHostBarExpandedW, Math.max(360, b.width - 16)) : 140
  const h = expanded ? remoteHostBarExpandedH : 10
  const x = Math.round(b.x + (b.width - w) / 2)
  const y = b.y
  remoteHostBarWindow.setBounds({ x, y, width: w, height: h })
  if (sendState && !remoteHostBarWindow.webContents.isLoading()) {
    remoteHostBarWindow.webContents.send('remote-host-bar:state', remoteHostBarState)
  }
}

function hideRemoteHostBar() {
  unregisterRemoteHostHotkeys()
  if (remoteHostBarTimer) {
    clearInterval(remoteHostBarTimer)
    remoteHostBarTimer = null
  }
  remoteHostBarCollapseAt = 0
  remoteHostBarState.pinned = false
  remoteHostBarState.expanded = false
  if (remoteHostBarWindow && !remoteHostBarWindow.isDestroyed()) {
    remoteHostBarWindow.hide()
  }
}

function showRemoteHostBar(payload = {}) {
  remoteHostBarState = {
    peerName: String(payload.peerName || '同事'),
    allowControl: Boolean(payload.allowControl),
    expanded: false,
    pinned: false,
    language: desktopConfig.language || 'zh-CN'
  }
  registerRemoteHostHotkeys()
  if (!remoteHostBarWindow || remoteHostBarWindow.isDestroyed()) {
    remoteHostBarWindow = new BrowserWindow({
      width: 140,
      height: 10,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: false,
      show: false,
      hasShadow: false,
      webPreferences: {
        preload: path.join(__dirname, 'remoteHostBarPreload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })
    remoteHostBarWindow.setAlwaysOnTop(true, 'screen-saver')
    remoteHostBarWindow.loadFile(path.join(__dirname, 'remoteHostBar.html'))
    remoteHostBarWindow.webContents.once('did-finish-load', () => {
      if (remoteHostBarWindow && !remoteHostBarWindow.isDestroyed()) {
        remoteHostBarWindow.webContents.send('remote-host-bar:state', remoteHostBarState)
      }
    })
    remoteHostBarWindow.on('closed', () => {
      if (remoteHostBarTimer) {
        clearInterval(remoteHostBarTimer)
        remoteHostBarTimer = null
      }
      remoteHostBarWindow = null
    })
  }
  positionRemoteHostBar(false)
  if (!remoteHostBarWindow.isVisible()) {
    remoteHostBarWindow.showInactive()
  }
  if (!remoteHostBarTimer) {
    remoteHostBarTimer = setInterval(() => {
      if (!remoteHostBarWindow || remoteHostBarWindow.isDestroyed() || !remoteHostBarWindow.isVisible()) {
        return
      }
      const pt = screen.getCursorScreenPoint()
      const primary = screen.getPrimaryDisplay()
      const b = primary.bounds
      const centerX = b.x + b.width / 2
      const hitHalfW = remoteHostBarState.expanded ? Math.ceil(remoteHostBarExpandedW / 2) + 16 : 120
      const hitMaxY = b.y + (remoteHostBarState.expanded ? remoteHostBarExpandedH + 6 : 14)
      const isHovering = pt.y >= b.y && pt.y <= hitMaxY && Math.abs(pt.x - centerX) <= hitHalfW

      if (isHovering || remoteHostBarState.pinned) {
        remoteHostBarCollapseAt = 0
        if (!remoteHostBarState.expanded) {
          remoteHostBarState.expanded = true
          positionRemoteHostBar(true)
        }
      } else if (remoteHostBarState.expanded) {
        if (!remoteHostBarCollapseAt) {
          remoteHostBarCollapseAt = Date.now() + 260
        } else if (Date.now() >= remoteHostBarCollapseAt) {
          remoteHostBarCollapseAt = 0
          remoteHostBarState.expanded = false
          positionRemoteHostBar(false)
        }
      }
    }, 120)
  }
}

ipcMain.on('remote:show-host-bar', (_event, payload) => {
  showRemoteHostBar(payload || {})
})
ipcMain.on('remote:update-host-bar', (_event, payload) => {
  if (!remoteHostBarWindow || remoteHostBarWindow.isDestroyed()) return
  remoteHostBarState = {
    ...remoteHostBarState,
    peerName: payload?.peerName !== undefined ? String(payload.peerName) : remoteHostBarState.peerName,
    allowControl: payload?.allowControl !== undefined ? Boolean(payload.allowControl) : remoteHostBarState.allowControl,
    language: desktopConfig.language || 'zh-CN'
  }
  if (!remoteHostBarWindow.webContents.isLoading()) {
    remoteHostBarWindow.webContents.send('remote-host-bar:state', remoteHostBarState)
  }
})
ipcMain.on('remote:hide-host-bar', () => {
  hideRemoteHostBar()
})
ipcMain.on('remote-host-bar:resize', (_event, size) => {
  const nextW = Math.max(360, Math.min(1100, Number(size?.width) || 680))
  const nextH = Math.max(54, Math.min(96, Number(size?.height) || 62))
  if (Math.abs(nextW - remoteHostBarExpandedW) > 2 || Math.abs(nextH - remoteHostBarExpandedH) > 2) {
    remoteHostBarExpandedW = nextW
    remoteHostBarExpandedH = nextH
    if (remoteHostBarState.expanded) {
      positionRemoteHostBar(true, false)
    }
  }
})
ipcMain.on('remote-host-bar:toggle-pin', () => {
  if (!remoteHostBarWindow || remoteHostBarWindow.isDestroyed()) return
  const nextPinned = !remoteHostBarState.pinned
  remoteHostBarState.pinned = nextPinned
  if (nextPinned) {
    remoteHostBarCollapseAt = 0
    remoteHostBarState.expanded = true
    positionRemoteHostBar(true)
  } else if (!remoteHostBarWindow.webContents.isLoading()) {
    remoteHostBarWindow.webContents.send('remote-host-bar:state', remoteHostBarState)
  }
})
ipcMain.on('remote-host-bar:toggle-control', () => {
  safeSendToRenderer('remote-host-bar:action', 'toggle-control')
})
ipcMain.on('remote-host-bar:stop', () => {
  hideRemoteHostBar()
  safeSendToRenderer('remote-host-bar:action', 'stop')
})

ipcMain.handle('window:open-update', (_event, payload) => openUpdateWindow(payload || null))
ipcMain.handle('window:close-update', () => {
  if (updateWindow && !updateWindow.isDestroyed()) {
    updateWindow.close()
  }
  return { ok: true }
})
ipcMain.handle('window:open-whats-new', (_event, version) => openWhatsNewWindow(version || ''))
ipcMain.handle('window:close-whats-new', () => {
  if (whatsNewWindow && !whatsNewWindow.isDestroyed()) {
    whatsNewWindow.close()
  }
  return { ok: true }
})
ipcMain.handle('whats-new:mark-seen', (_event, version) => {
  markWhatsNewSeen(version || '')
  return { ok: true }
})
ipcMain.handle('logs:get-summary', () => appLogger.getSummary())
ipcMain.handle('logs:open-dir', () => {
  const summary = appLogger.getSummary()
  if (summary.dir) {
    fs.mkdirSync(summary.dir, { recursive: true })
    shell.openPath(summary.dir).catch(() => {})
  }
  return { ok: true, dir: summary.dir }
})
ipcMain.handle('logs:export', async (_event, payload = {}) => {
  try {
    const startDate = String(payload?.startDate || '').trim()
    const endDate = String(payload?.endDate || '').trim()
    const summary = appLogger.getSummary()
    if (!summary.fileCount) {
      return { ok: false, error: '暂无可导出的运行日志' }
    }
    const matching = appLogger.listLogFiles(startDate, endDate)
    if (!matching.length) {
      return { ok: false, error: '所选时间段内暂无运行日志' }
    }
    const rangeTag =
      startDate && endDate
        ? `${startDate}_to_${endDate}`
        : startDate || endDate || formatLocalDate()
    const defaultName = `nvv-link-logs-${rangeTag}.zip`
    const ownerWin = (settingsWindow && !settingsWindow.isDestroyed() ? settingsWindow : mainWindow) || undefined
    const res = await dialog.showSaveDialog(ownerWin, {
      title: '导出运行日志',
      defaultPath: path.join(app.getPath('downloads'), defaultName),
      filters: [{ name: 'ZIP 压缩包', extensions: ['zip'] }]
    })
    if (res.canceled || !res.filePath) {
      return { ok: false, canceled: true }
    }
    return appLogger.exportZip({
      startDate,
      endDate,
      destPath: res.filePath,
      envInfo: {
        appName: app.getName(),
        version: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
        osRelease: os.release(),
        electron: process.versions.electron
      }
    })
  } catch (err) {
    return { ok: false, error: err?.message || String(err) }
  }
})
ipcMain.handle('update:get-init-info', () => latestUpdateInfo)
ipcMain.handle('window:open-settings', (_event, payload) => openSettingsWindow(payload || {}))
ipcMain.handle('window:close-settings', () => {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.close()
  }
  return { ok: true }
})
ipcMain.handle('settings:get-init-state', () => latestSettingsInitState)
ipcMain.handle('settings:dispatch-action', (_event, actionPayload) => {
  safeSendToRenderer('settings:sync-action', actionPayload)
  return { ok: true }
})
ipcMain.handle('chat-popout:open', (_event, payload) => openChatPopoutWindow(payload || {}))
ipcMain.handle('chat-popout:get-init-state', (_event, sessionId) => {
  const sid = String(sessionId || '').trim()
  const data = popoutInitStates.get(sid) || null
  popoutInitStates.delete(sid)
  return data
})
ipcMain.handle('chat-popout:sync-state', (_event, { sessionId = '', patch = null } = {}) => {
  const sid = String(sessionId || '').trim()
  if (!sid || !patch) return { ok: false }
  if (popoutInitStates.has(sid)) {
    const prev = popoutInitStates.get(sid) || {}
    popoutInitStates.set(sid, { ...prev, ...patch })
  }
  const win = chatPopoutWindows.get(sid)
  if (win && !win.isDestroyed()) {
    win.webContents.send('chat-popout:state-updated', patch)
    return { ok: true }
  }
  return { ok: false }
})
ipcMain.handle('chat-popout:dispatch-action', (_event, actionPayload) => {
  safeSendToRenderer('chat-popout:action', actionPayload)
  return { ok: true }
})
ipcMain.handle('lan:get-peers', () => getMergedPeersList())
ipcMain.handle('lan:seed-peer-ips', (_event, ips) => {
  lanP2p.seedKnownPeerIps(Array.isArray(ips) ? ips : [])
  return { ok: true }
})
ipcMain.handle('lan:refresh-peers', () => {
  lanP2p._broadcastPresence()
  lanP2p.sweepLocalSubnets()
  ipmsgCompat._broadcastEntry()
  ipmsgCompat.sweepLocalSubnets()
  return getMergedPeersList()
})
ipcMain.handle('lan:get-status', () => lanP2p.getStatus())
ipcMain.handle('lan:update-user', (_event, user) => {
  if (user && user.name) {
    desktopConfig.lastUserProfile = user
    try {
      fs.mkdirSync(app.getPath('userData'), { recursive: true })
      fs.writeFileSync(getConfigFilePath(), JSON.stringify(desktopConfig, null, 2), 'utf8')
    } catch {
      // ignore
    }
  }
  lanP2p.updateSelfUser(user)
  ipmsgCompat.updateSelfUser(user)
  return lanP2p.getStatus()
})
ipcMain.handle('lan:send-event', async (_event, { targetUserIds = [], eventPayload }) => {
  const lanTargets = []
  const ipmsgTargets = []
  for (const uid of targetUserIds) {
    if (String(uid).startsWith('ipmsg-')) {
      ipmsgTargets.push(String(uid).slice('ipmsg-'.length))
    } else {
      lanTargets.push(uid)
    }
  }
  const outboundPayload =
    eventPayload?.type === 'message:new' && eventPayload.data
      ? chatStorageV2.hydrateObjectMediaClone(eventPayload, getChatStoreScanDirs())
      : eventPayload
  let deliveredCount = 0
  if (lanTargets.length > 0) {
    const res =
      outboundPayload?.type === 'message:new' && outboundPayload.data?.filePath
        ? await lanP2p.sendFileToPeers(lanTargets, outboundPayload.data.filePath, outboundPayload.data)
        : await lanP2p.sendEventToPeers(lanTargets, outboundPayload)
    if (res?.deliveredCount) deliveredCount += res.deliveredCount
  }
  if (ipmsgTargets.length > 0 && outboundPayload?.type === 'message:new') {
    for (const ip of ipmsgTargets) {
      if (ipmsgCompat.sendMessageToPeer(ip, outboundPayload.data)) {
        deliveredCount += 1
      }
    }
  }
  return { ok: deliveredCount > 0, deliveredCount }
})
ipcMain.handle('lan:register-group-file', (_event, payload) => {
  return lanP2p.registerGroupFile(payload || {})
})
ipcMain.handle('lan:unregister-group-file', (_event, fileId) => {
  return lanP2p.unregisterGroupFile(fileId)
})
ipcMain.handle('lan:download-group-file', (_event, payload) => {
  return lanP2p.downloadGroupFile(payload || {})
})
ipcMain.handle('lan:download-pending-file', (_event, payload) => {
  const p = payload || {}
  if (p.ipmsgOffer) {
    return ipmsgCompat.downloadOfferedFile(p.ipmsgOffer)
  }
  return lanP2p.downloadDeferredFile(p)
})

function runExecFile(bin, args = []) {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: 4000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout || ''), stderr: String(stderr || '') })
    })
  })
}

async function inspectPortOccupant(port) {
  const p = Number(port) || 2425
  const portSuffix = `:${p}`
  if (process.platform === 'win32') {
    const res = await runExecFile('netstat', ['-ano', '-p', 'UDP'])
    return res.stdout
      .split(/\r?\n/)
      .filter((line) => line.includes(portSuffix))
      .join('\n')
      .trim()
  }
  let res = await runExecFile('ss', ['-ulnp'])
  if (!res.ok || !res.stdout) {
    res = await runExecFile('netstat', ['-ulnp'])
  }
  return res.stdout
    .split(/\r?\n/)
    .filter((line) => line.includes(portSuffix))
    .join('\n')
    .trim()
}

ipcMain.handle('compat:check-port', async (_event, port) => {
  const targetPort = Number(port) || Number(desktopConfig.ipmsgPort) || 2425
  const status = ipmsgCompat.getStatus()
  const occupant = await inspectPortOccupant(targetPort)
  const occupiedByOther =
    Boolean(occupant) && !status.running
  return {
    ...status,
    checkedPort: targetPort,
    occupiedByOther,
    occupantInfo: occupant
  }
})

ipcMain.handle('compat:force-recover', async (_event, port) => {
  const targetPort = Number(port) || Number(desktopConfig.ipmsgPort) || 2425
  if (process.platform !== 'win32') {
    const occupant = await inspectPortOccupant(targetPort)
    const pidMatches = [...occupant.matchAll(/pid=(\d+)/g)].map((m) => Number(m[1]))
    for (const pid of pidMatches) {
      if (pid && pid !== process.pid) {
        await runExecFile('kill', ['-9', String(pid)])
      }
    }
    await runExecFile('fuser', ['-k', `${targetPort}/udp`, `${targetPort}/tcp`])
    await new Promise((r) => setTimeout(r, 400))
  } else {
    const occupant = await inspectPortOccupant(targetPort)
    const lines = occupant.split(/\r?\n/).filter(Boolean)
    for (const line of lines) {
      const parts = line.trim().split(/\s+/)
      const pid = Number(parts[parts.length - 1])
      if (pid && pid !== process.pid) {
        await runExecFile('taskkill', ['/F', '/PID', String(pid)])
      }
    }
    await new Promise((r) => setTimeout(r, 400))
  }

  desktopConfig.ipmsg2425Enabled = true
  desktopConfig.ipmsgPort = targetPort
  const startRes = await ipmsgCompat.start({
    config: {
      enabled: true,
      port: targetPort,
      whitelistSubnets: desktopConfig.whitelistSubnets,
      autoAcceptFiles: desktopConfig.autoAcceptFiles,
      autoAcceptMaxMB: desktopConfig.autoAcceptMaxMB,
      blockDangerousAutoAccept: desktopConfig.blockDangerousAutoAccept,
      autoSaveDir: desktopConfig.autoSaveDir
    }
  })
  const status = ipmsgCompat.getStatus()
  const occupantAfter = await inspectPortOccupant(targetPort)
  return {
    ...status,
    checkedPort: targetPort,
    recovered: Boolean(startRes?.running),
    occupiedByOther: Boolean(occupantAfter) && !status.running,
    occupantInfo: occupantAfter
  }
})

function probeLocalHttpPing(port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const req = http.get(
      { hostname: '127.0.0.1', port: Number(port) || 3001, path: '/p2p/ping', timeout: timeoutMs },
      (res) => {
        res.resume()
        resolve(res.statusCode === 200)
      }
    )
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

async function inspectFirewallStatus(p2pPort, discoveryPort, compatPort) {
  if (process.platform === 'win32') {
    const stateRes = await runExecFile('netsh', ['advfirewall', 'show', 'allprofiles', 'state'])
    const stateText = stateRes.stdout || ''
    const hasOn = /\b(ON|启用|开启)\b/i.test(stateText)
    const hasOff = /\b(OFF|禁用|关闭)\b/i.test(stateText)
    const firewallActive = hasOn ? true : hasOff ? false : null

    const rulesRes = await runExecFile('netsh', ['advfirewall', 'firewall', 'show', 'rule', 'name=all', 'dir=in'])
    const blocks = (rulesRes.stdout || '').split(/\r?\n\s*\r?\n/)
    const relevantRules = []
    const portRegex = new RegExp(`\\b(${p2pPort}|${discoveryPort}|${compatPort})\\b`)
    for (const blk of blocks) {
      if (/(nvv-link|nvv_link|electron)/i.test(blk) || portRegex.test(blk)) {
        const nameMatch = blk.match(/(?:Rule Name|规则名称)\s*:\s*(.+)/i)
        const actionMatch = blk.match(/(?:Action|操作)\s*:\s*(.+)/i)
        const enabledMatch = blk.match(/(?:Enabled|已启用)\s*:\s*(.+)/i)
        if (nameMatch) {
          relevantRules.push({
            name: nameMatch[1].trim(),
            action: actionMatch ? actionMatch[1].trim() : '',
            enabled: enabledMatch ? enabledMatch[1].trim() : ''
          })
        }
      }
    }
    const allowRuleCount = relevantRules.filter((r) => /(Allow|允许)/i.test(r.action) && /(Yes|是)/i.test(r.enabled)).length
    const blockRuleCount = relevantRules.filter((r) => /(Block|阻止)/i.test(r.action) && /(Yes|是)/i.test(r.enabled)).length

    return {
      platform: 'win32',
      active: firewallActive,
      summary:
        firewallActive === true
          ? `Windows 防火墙已开启（匹配到 ${allowRuleCount} 条放行规则${blockRuleCount ? `，${blockRuleCount} 条拦截规则` : ''}）`
          : firewallActive === false
            ? 'Windows 防火墙已关闭'
            : '未能读取 Windows 防火墙状态',
      rules: relevantRules.slice(0, 8),
      commands: [
        `netsh advfirewall firewall add rule name="NVV-Link P2P TCP ${p2pPort}" dir=in action=allow protocol=TCP localport=${p2pPort}`,
        `netsh advfirewall firewall add rule name="NVV-Link P2P UDP ${discoveryPort}" dir=in action=allow protocol=UDP localport=${discoveryPort}`,
        `netsh advfirewall firewall add rule name="NVV-Link Compat ${compatPort}" dir=in action=allow protocol=UDP localport=${compatPort}`
      ]
    }
  }

  const ufwRes = await runExecFile('ufw', ['status'])
  const fwRes = await runExecFile('firewall-cmd', ['--state'])
  const ufwOut = ufwRes.stdout.trim()
  const fwOut = fwRes.stdout.trim()
  let active = null
  let summary = '未检测到活跃的系统防火墙（或需要管理员权限查看）'
  if (/Status:\s*active/i.test(ufwOut)) {
    active = true
    summary = '检测到 ufw 防火墙已开启'
  } else if (/running/i.test(fwOut)) {
    active = true
    summary = '检测到 firewalld 防火墙已开启'
  } else if (/Status:\s*inactive/i.test(ufwOut)) {
    active = false
    summary = 'ufw 防火墙未开启'
  }
  return {
    platform: process.platform,
    active,
    summary,
    rules: [],
    commands: [
      `sudo ufw allow ${p2pPort}/tcp && sudo ufw allow ${discoveryPort}/udp && sudo ufw allow ${compatPort}/udp`,
      `sudo firewall-cmd --add-port=${p2pPort}/tcp --add-port=${discoveryPort}/udp --add-port=${compatPort}/udp --permanent && sudo firewall-cmd --reload`
    ]
  }
}

ipcMain.handle('compat:check-firewall', async (_event, payload = {}) => {
  const targetIp = String(payload?.targetIp || '').trim()
  const p2pStatus = lanP2p.getStatus()
  const compatStatus = ipmsgCompat.getStatus()
  const loopbackOk = p2pStatus.running ? await probeLocalHttpPing(p2pStatus.port) : false
  const firewall = await inspectFirewallStatus(p2pStatus.port, p2pStatus.discoveryPort, compatStatus.port)
  const unreachableHints = lanP2p.getUnreachableHints()

  let targetProbe = null
  if (targetIp) {
    const validIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(targetIp)
    if (!validIp) {
      targetProbe = { ip: targetIp, invalid: true }
    } else {
      const inWhitelist = isIpInSubnets(targetIp, desktopConfig.whitelistSubnets)
      const probeRes = await lanP2p.probePeerIp(targetIp, { force: true })
      targetProbe = {
        ip: targetIp,
        invalid: false,
        inWhitelist,
        p2pReachable: Boolean(probeRes?.ok),
        p2pPort: p2pStatus.port,
        reason: probeRes?.reason || ''
      }
    }
  }

  return {
    checkedAt: Date.now(),
    localPorts: {
      p2pHttp: { port: p2pStatus.port, running: p2pStatus.running },
      p2pUdp: { port: p2pStatus.discoveryPort, running: Boolean(lanP2p.udpSocket) },
      compat: {
        port: compatStatus.port,
        running: compatStatus.running,
        enabled: desktopConfig.ipmsg2425Enabled !== false
      }
    },
    loopbackOk,
    firewall,
    unreachableHints,
    targetProbe
  }
})

// Optional Embedded Central Server IPC
ipcMain.handle('server:get-status', () => getEmbeddedServerStatus())
ipcMain.handle('server:start', (_event, opts) => startEmbeddedServer(opts?.port))
ipcMain.handle('server:stop', () => stopEmbeddedServer())

function compareSemver(a = '', b = '') {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0)
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0)
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

function fetchJsonWithTimeout(url, timeoutMs = 4500, redirectsLeft = 2) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': `nvv-link/${app.getVersion()}`,
          Accept: 'application/json'
        },
        timeout: timeoutMs
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume()
          fetchJsonWithTimeout(res.headers.location, timeoutMs, redirectsLeft - 1).then(resolve, reject)
          return
        }
        if (res.statusCode !== 200) {
          res.resume()
          reject(new Error(`HTTP ${res.statusCode}`))
          return
        }
        const chunks = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
          } catch (err) {
            reject(err)
          }
        })
      }
    )
    req.on('error', reject)
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('timeout'))
    })
  })
}

async function checkLatestRelease({ force = false } = {}) {
  const currentVersion = app.getVersion()
  const now = Date.now()
  if (!force) {
    if (desktopConfig.autoCheckUpdate === false) {
      return { ok: false, skipped: 'disabled', currentVersion }
    }
    if (now - (desktopConfig.lastVersionCheckAt || 0) < 24 * 60 * 60 * 1000) {
      return { ok: false, skipped: 'cooldown', currentVersion }
    }
  }

  desktopConfig.lastVersionCheckAt = now
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true })
    fs.writeFileSync(getConfigFilePath(), JSON.stringify(desktopConfig, null, 2), 'utf8')
  } catch {
    // ignore
  }

  const sources = [
    {
      name: 'gitee',
      url: 'https://gitee.com/api/v5/repos/moryHub/nvv-link/releases/latest',
      fallbackPage: 'https://gitee.com/moryHub/nvv-link/releases'
    },
    {
      name: 'github',
      url: 'https://api.github.com/repos/moryHub/nvv-link/releases/latest',
      fallbackPage: 'https://github.com/moryHub/nvv-link/releases'
    }
  ]

  for (const src of sources) {
    try {
      const data = await fetchJsonWithTimeout(src.url, 4500)
      const tag = String(data?.tag_name || '').trim()
      if (!tag) continue
      const latestVersion = tag.replace(/^v/i, '')
      const hasUpdate = compareSemver(latestVersion, currentVersion) > 0
      return {
        ok: true,
        hasUpdate,
        currentVersion,
        latestVersion,
        releaseName: String(data?.name || tag),
        notes: String(data?.body || '').slice(0, 1200),
        url: String(data?.html_url || src.fallbackPage),
        source: src.name
      }
    } catch {
      // Intranet or unreachable source: silently try next
    }
  }
  return { ok: false, offline: true, currentVersion }
}

ipcMain.handle('app:check-update', (_event, payload = {}) => {
  return checkLatestRelease({ force: Boolean(payload?.force) })
})
