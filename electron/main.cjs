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
  dialog
} = require('electron')
const path = require('path')
const fs = require('fs')
const os = require('os')
const { exec } = require('child_process')
const { startImServer, getLocalIPv4List } = require('../server/index.js')
const { LanP2pEngine, getNetworkInterfacesList } = require('./lanP2p.cjs')
const { IpmsgCompatEngine } = require('./ipmsgCompat.cjs')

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
  autoStartServer: false,
  bindInterface: '0.0.0.0',
  serverPort: 3001,
  autoAcceptFiles: true,
  autoSaveDir: '',
  ipmsg2425Enabled: true,
  ipmsgPort: 2425,
  lockEnabled: false,
  lockPassword: '',
  showHotkey: 'Alt+W',
  screenshotHotkey: 'Alt+A',
  whitelistSubnets: ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'],
  lastUserProfile: null
}

let desktopConfig = { ...DEFAULT_DESKTOP_CONFIG }

function getConfigFilePath() {
  return path.join(app.getPath('userData'), 'desktop-config.json')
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
}

async function saveDesktopConfig(nextConfig) {
  desktopConfig = { ...desktopConfig, ...nextConfig }
  if (!desktopConfig.autoSaveDir) {
    desktopConfig.autoSaveDir = getDefaultSaveDir()
  }
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true })
    fs.writeFileSync(getConfigFilePath(), JSON.stringify(desktopConfig, null, 2), 'utf8')
  } catch (err) {
    console.error('[Config] Failed to save desktop config:', err.message)
  }

  registerGlobalHotkeys()
  try {
    await lanP2p.updateConfig({
      bindInterface: desktopConfig.bindInterface,
      port: desktopConfig.serverPort,
      whitelistSubnets: desktopConfig.whitelistSubnets,
      autoAcceptFiles: desktopConfig.autoAcceptFiles,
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
        await captureAndSendScreenshot()
      })
    } catch (err) {
      console.warn('[Hotkey] Failed to register screenshotHotkey:', accel, err.message)
    }
  }
}

let cropWindow = null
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

function openStandaloneImageWindow(url) {
  if (!url || typeof url !== 'string') return
  const trimmed = url.trim()
  if (!/^(data:image\/|https?:\/\/)/i.test(trimmed)) return
  if (imagePreviewWindow && !imagePreviewWindow.isDestroyed()) {
    imagePreviewWindow.show()
    imagePreviewWindow.focus()
    imagePreviewWindow.webContents.send('image-window:init', url)
    return
  }
  imagePreviewWindow = new BrowserWindow({
    width: 880,
    height: 660,
    minWidth: 480,
    minHeight: 360,
    title: '图片查看 - 内网Link',
    backgroundColor: '#1a1c20',
    icon: resolveIconPath(process.platform === 'win32' ? 'icon.ico' : '256x256.png') || getTrayImage(),
    webPreferences: {
      preload: path.join(__dirname, 'imagePreviewPreload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  imagePreviewWindow.setMenuBarVisibility(false)
  imagePreviewWindow.loadFile(path.join(__dirname, 'imagePreview.html'))
  imagePreviewWindow.webContents.once('did-finish-load', () => {
    imagePreviewWindow?.webContents.send('image-window:init', url)
  })
  imagePreviewWindow.on('closed', () => {
    imagePreviewWindow = null
  })
}

function safeSendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

async function captureAndSendScreenshot({ hideWindow = false } = {}) {
  if (cropWindow && !cropWindow.isDestroyed()) {
    cropWindow.focus()
    return { ok: true }
  }
  const wasVisible = Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible())
  try {
    if (hideWindow && wasVisible) {
      mainWindow.hide()
      await new Promise((resolve) => setTimeout(resolve, 260))
    }
    const cursorPoint = screen.getCursorScreenPoint()
    const targetDisplay = screen.getDisplayNearestPoint(cursorPoint) || screen.getPrimaryDisplay()
    const { x, y, width, height } = targetDisplay.bounds
    const scale = Math.max(1, targetDisplay.scaleFactor || 1)
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: Math.round(width * scale), height: Math.round(height * scale) }
    })
    if (sources.length > 0) {
      const matchedSource =
        sources.find((s) => String(s.display_id) === String(targetDisplay.id)) || sources[0]
      const fullDataUrl = matchedSource.thumbnail.toDataURL()
      cropWindow = new BrowserWindow({
        x,
        y,
        width,
        height,
        frame: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        movable: false,
        fullscreenable: true,
        enableLargerThanScreen: true,
        backgroundColor: '#000000',
        webPreferences: {
          preload: path.join(__dirname, 'screenshotCropPreload.cjs'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false
        }
      })
      cropWindow.setAlwaysOnTop(true, 'screen-saver')
      cropWindow.loadFile(path.join(__dirname, 'screenshotCrop.html'))
      cropWindow.webContents.once('did-finish-load', () => {
        cropWindow?.webContents.send('crop:init-image', fullDataUrl)
      })
      cropWindow.on('closed', () => {
        cropWindow = null
      })
      return { ok: true }
    }
  } catch (err) {
    console.warn('[Screenshot] Capture failed:', err.message)
  }
  if (hideWindow && wasVisible) {
    showMainWindow()
  }
  return { ok: false }
}

ipcMain.on('screenshot:crop-confirm', (_event, croppedDataUrl) => {
  if (cropWindow && !cropWindow.isDestroyed()) {
    cropWindow.close()
  }
  showMainWindow()
  if (croppedDataUrl) {
    mainWindow?.webContents.send('screenshot:captured', croppedDataUrl)
  }
})

ipcMain.on('screenshot:crop-cancel', () => {
  if (cropWindow && !cropWindow.isDestroyed()) {
    cropWindow.close()
  }
  showMainWindow()
})

// Guaranteed non-empty 16x16 blue fallback PNG in case disk icon paths fail
const FALLBACK_TRAY_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAWElEQVR42mP4z8DwH4hvMDAMwIAxQAwK4QMQY2JgYJjAwMAwA8YMDAwM/xE1MDAwMAwHYQYGhgQGBoYpDAwMNxkYGC4iGgDShEwMDAxXGRgYLiIahGwAAF8wE38t3N2MAAAAAElFTkSuQmCC'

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
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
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
  mainWindow.webContents.on('did-fail-load', (_event, code, desc, url) => {
    logStartup(`[Main] did-fail-load: ${code} ${desc} (${url})`)
  })
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logStartup(`[Main] render-process-gone: ${JSON.stringify(details)}`)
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
    const lines = [`内网Link (${unreadTotal} 条未读消息)`]
    for (const item of unreadItems.slice(0, 4)) {
      lines.push(`${item.title} (${item.count}): ${String(item.preview || '').slice(0, 24)}`)
    }
    tray.setToolTip(lines.join('\n'))
  } else {
    tray.setToolTip('内网Link (nvv-link)')
  }
  tray.setContextMenu(buildTrayContextMenu())
}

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
  tray.on('click', () => openTrayTarget())
  tray.on('double-click', () => openTrayTarget())
  tray.on('right-click', () => {
    // Prevent Linux/UOS DDE tray menu from auto-closing due to tray.setImage/setContextMenu updates
    trayMenuCooldownUntil = Date.now() + 6000
  })
}

function showMainWindow() {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
  stopTrayFlash()
}

let isWindowShaking = false
function shakeMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed() || isWindowShaking) return
  showMainWindow()
  if (mainWindow.isMaximized()) return
  isWindowShaking = true
  const [origX, origY] = mainWindow.getPosition()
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
      if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isMaximized()) {
        mainWindow.setPosition(origX + dx, origY + dy)
      }
      if (idx === offsets.length - 1) {
        isWindowShaking = false
      }
    }, idx * 28)
  })
}

function startTrayFlash() {
  createTray()
  if (!tray || tray.isDestroyed() || flashTimer || !desktopConfig.enableTrayFlash) return
  const normalIcon = getTrayImage()
  const blankIcon = nativeImage.createFromDataURL(TRANSPARENT_TRAY_DATA_URL).resize({ width: 22, height: 22 })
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
      tray.setImage(getTrayImage())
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
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.nvv.link')
    }
    loadDesktopConfig()

    // Create window and tray immediately so UOS never appears unresponsive
    createWindow()
    try {
      createTray()
    } catch (err) {
      logStartup(`[Tray] createTray warning: ${err.message}`)
    }
    registerGlobalHotkeys()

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
          autoSaveDir: desktopConfig.autoSaveDir,
          groupFilesIndexPath: path.join(app.getPath('userData'), 'group-files.json')
        },
        onPeersChange: () => emitMergedPeers(),
        onIncomingEvent: (eventPayload) => {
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
          autoSaveDir: desktopConfig.autoSaveDir,
          groupFilesIndexPath: path.join(app.getPath('userData'), 'group-files.json')
        },
        onPeersChange: () => emitMergedPeers(),
        onIncomingMessage: (msg) => {
          safeSendToRenderer('lan:incoming-event', { type: 'message:new', data: msg })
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

let cleanupDone = false
app.on('before-quit', async (event) => {
  isQuitting = true
  if (cleanupDone) return
  event.preventDefault()
  cleanupDone = true
  stopTrayFlash()
  globalShortcut.unregisterAll()
  try {
    await Promise.allSettled([ipmsgCompat.stop(), lanP2p.stop(), stopEmbeddedServer()])
  } catch {
    // ignore
  }
  app.exit(0)
})

// Window IPC
ipcMain.on('window:minimize', () => {
  createTray()
  mainWindow?.minimize()
})
ipcMain.on('window:toggle-maximize', () => {
  if (!mainWindow) return
  if (mainWindow.isMaximized()) mainWindow.unmaximize()
  else mainWindow.maximize()
})
ipcMain.on('window:close', () => {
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
ipcMain.on('window:shake', () => {
  if (desktopConfig.enableWindowShake !== false) {
    shakeMainWindow()
  }
})
ipcMain.on('window:screen-crack', (_event, text) => {
  showScreenCrackOverlay(text)
})
ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() || false)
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
ipcMain.handle('desktop:get-info', () => ({
  platform: process.platform,
  arch: process.arch,
  version: app.getVersion(),
  userDataDir: app.getPath('userData'),
  serverDataDir: getServerDataDir(),
  localIps: getLocalIPv4List(),
  nics: getNetworkInterfacesList()
}))
ipcMain.handle('desktop:capture-screen', (_event, opts) => captureAndSendScreenshot(opts))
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
ipcMain.handle('window:open-image', (_event, url) => {
  openStandaloneImageWindow(url)
  return { ok: true }
})
ipcMain.handle('lan:get-peers', () => getMergedPeersList())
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
  let deliveredCount = 0
  if (lanTargets.length > 0) {
    const res =
      eventPayload?.type === 'message:new' && eventPayload.data?.filePath
        ? await lanP2p.sendFileToPeers(lanTargets, eventPayload.data.filePath, eventPayload.data)
        : await lanP2p.sendEventToPeers(lanTargets, eventPayload)
    if (res?.deliveredCount) deliveredCount += res.deliveredCount
  }
  if (ipmsgTargets.length > 0 && eventPayload?.type === 'message:new') {
    for (const ip of ipmsgTargets) {
      if (ipmsgCompat.sendMessageToPeer(ip, eventPayload.data)) {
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

function runShellCmd(cmd) {
  return new Promise((resolve) => {
    exec(cmd, { timeout: 4000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout || ''), stderr: String(stderr || '') })
    })
  })
}

async function inspectPortOccupant(port) {
  const p = Number(port) || 2425
  if (process.platform === 'win32') {
    const res = await runShellCmd(`netstat -ano -p UDP | findstr :${p}`)
    return res.stdout.trim()
  }
  const res = await runShellCmd(`ss -ulnp 2>/dev/null | grep :${p} || netstat -ulnp 2>/dev/null | grep :${p}`)
  return res.stdout.trim()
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
        await runShellCmd(`kill -9 ${pid} >/dev/null 2>&1 || true`)
      }
    }
    await runShellCmd(`fuser -k ${targetPort}/udp ${targetPort}/tcp >/dev/null 2>&1 || true`)
    await new Promise((r) => setTimeout(r, 400))
  } else {
    const occupant = await inspectPortOccupant(targetPort)
    const lines = occupant.split(/\r?\n/).filter(Boolean)
    for (const line of lines) {
      const parts = line.trim().split(/\s+/)
      const pid = Number(parts[parts.length - 1])
      if (pid && pid !== process.pid) {
        await runShellCmd(`taskkill /F /PID ${pid}`)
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

// Optional Embedded Central Server IPC
ipcMain.handle('server:get-status', () => getEmbeddedServerStatus())
ipcMain.handle('server:start', (_event, opts) => startEmbeddedServer(opts?.port))
ipcMain.handle('server:stop', () => stopEmbeddedServer())
