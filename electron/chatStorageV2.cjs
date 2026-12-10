const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const MEDIA_SCHEME = 'nvv-media://local/'
const INLINE_MEDIA_THRESHOLD = 1024
const DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+|video\/[a-zA-Z0-9.+-]+|audio\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i

const MIME_TO_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/bmp': 'bmp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg'
}

const EXT_TO_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg'
}

function getSessionFileName(sessionId) {
  const raw = String(sessionId || 'unknown')
  const safePrefix = raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60) || 'session'
  const hash8 = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 8)
  return `${safePrefix}_${hash8}.jsonl`
}

function getMetaPath(dir) {
  return path.join(dir, 'meta.json')
}

function getSessionsDir(dir) {
  return path.join(dir, 'sessions')
}

function getMediaDir(dir) {
  return path.join(dir, 'media')
}

function isMediaUrl(val) {
  return typeof val === 'string' && val.startsWith(MEDIA_SCHEME)
}

function resolveMediaFilePath(mediaUrl, candidateDirs = []) {
  if (!isMediaUrl(mediaUrl)) return ''
  const rawName = mediaUrl.slice(MEDIA_SCHEME.length).split('?')[0].split('#')[0]
  if (!rawName || rawName.includes('/') || rawName.includes('\\') || rawName.includes('..') || rawName.includes('\0')) {
    return ''
  }
  const safeName = path.basename(rawName)
  for (const baseDir of candidateDirs) {
    if (!baseDir) continue
    const candidate = path.join(getMediaDir(baseDir), safeName)
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate
      }
    } catch {
      // ignore
    }
  }
  return ''
}

function externalizeDataUrl(dataUrl, targetDirs = []) {
  if (typeof dataUrl !== 'string' || dataUrl.length <= INLINE_MEDIA_THRESHOLD) {
    return dataUrl
  }
  if (!dataUrl.startsWith('data:')) return dataUrl
  const match = dataUrl.match(DATA_URL_RE)
  if (!match) return dataUrl

  const mime = match[1].toLowerCase()
  const ext = MIME_TO_EXT[mime] || 'bin'
  let buf
  try {
    buf = Buffer.from(match[2], 'base64')
  } catch {
    return dataUrl
  }
  if (!buf || buf.length === 0) return dataUrl

  const sha1 = crypto.createHash('sha1').update(buf).digest('hex')
  const fileName = `${sha1}.${ext}`

  let wroteAny = false
  for (const dir of targetDirs) {
    if (!dir) continue
    try {
      const mDir = getMediaDir(dir)
      fs.mkdirSync(mDir, { recursive: true })
      const filePath = path.join(mDir, fileName)
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, buf)
      }
      wroteAny = true
      break // store media once in primary writable dir to avoid duplicating large binary files
    } catch {
      // try fallback dir
    }
  }
  return wroteAny ? `${MEDIA_SCHEME}${fileName}` : dataUrl
}

function externalizeMessageMediaInPlace(msg, targetDirs = []) {
  if (!msg || typeof msg !== 'object') return msg
  if (typeof msg.content === 'string' && msg.content.startsWith('data:')) {
    msg.content = externalizeDataUrl(msg.content, targetDirs)
  }
  if (typeof msg.fileUrl === 'string' && msg.fileUrl.startsWith('data:')) {
    msg.fileUrl = externalizeDataUrl(msg.fileUrl, targetDirs)
  }
  if (typeof msg.senderAvatar === 'string' && msg.senderAvatar.startsWith('data:')) {
    msg.senderAvatar = externalizeDataUrl(msg.senderAvatar, targetDirs)
  }
  if (Array.isArray(msg.images)) {
    for (const img of msg.images) {
      if (img && typeof img.content === 'string' && img.content.startsWith('data:')) {
        img.content = externalizeDataUrl(img.content, targetDirs)
      }
    }
  }
  if (msg.quote && typeof msg.quote === 'object') {
    externalizeMessageMediaInPlace(msg.quote, targetDirs)
  }
  if (Array.isArray(msg.forwardItems)) {
    for (const item of msg.forwardItems) {
      externalizeMessageMediaInPlace(item, targetDirs)
    }
  }
  return msg
}

function externalizeMetaMediaInPlace(meta, targetDirs = []) {
  if (!meta || typeof meta !== 'object') return meta
  if (meta.profile?.currentUser && typeof meta.profile.currentUser.avatar === 'string') {
    meta.profile.currentUser.avatar = externalizeDataUrl(meta.profile.currentUser.avatar, targetDirs)
  }
  if (Array.isArray(meta.contacts)) {
    for (const c of meta.contacts) {
      if (c && typeof c.avatar === 'string' && c.avatar.startsWith('data:')) {
        c.avatar = externalizeDataUrl(c.avatar, targetDirs)
      }
    }
  }
  if (Array.isArray(meta.favoriteStickers)) {
    meta.favoriteStickers = meta.favoriteStickers.map((st) =>
      typeof st === 'string' && st.startsWith('data:') ? externalizeDataUrl(st, targetDirs) : st
    )
  }
  return meta
}

function hydrateMediaUrl(val, candidateDirs = []) {
  if (!isMediaUrl(val)) return val
  const filePath = resolveMediaFilePath(val, candidateDirs)
  if (!filePath) return val
  try {
    const ext = path.extname(filePath).slice(1).toLowerCase()
    const mime = EXT_TO_MIME[ext] || 'application/octet-stream'
    const buf = fs.readFileSync(filePath)
    return `data:${mime};base64,${buf.toString('base64')}`
  } catch {
    return val
  }
}

function hydrateObjectMediaClone(obj, candidateDirs = []) {
  if (!obj || typeof obj !== 'object') return obj
  if (Array.isArray(obj)) {
    return obj.map((item) => hydrateObjectMediaClone(item, candidateDirs))
  }
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string' && isMediaUrl(v)) {
      out[k] = hydrateMediaUrl(v, candidateDirs)
    } else if (v && typeof v === 'object') {
      out[k] = hydrateObjectMediaClone(v, candidateDirs)
    } else {
      out[k] = v
    }
  }
  return out
}

function atomicWriteText(filePath, text) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  if (fs.existsSync(filePath)) {
    try {
      const stat = fs.statSync(filePath)
      if (stat.size > 2) {
        fs.copyFileSync(filePath, `${filePath}.bak`)
      }
    } catch {
      // ignore backup error
    }
  }
  const tmp = `${filePath}.tmp`
  fs.writeFileSync(tmp, text, 'utf8')
  try {
    fs.renameSync(tmp, filePath)
  } catch {
    fs.writeFileSync(filePath, text, 'utf8')
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp)
    } catch {
      // ignore
    }
  }
}

function parseSessionJsonlFile(filePath) {
  const msgMap = new Map()
  let opCount = 0
  if (!fs.existsSync(filePath)) {
    return { messages: [], opCount: 0 }
  }
  const raw = fs.readFileSync(filePath, 'utf8')
  if (!raw) return { messages: [], opCount: 0 }

  const lines = raw.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    let rec
    try {
      rec = JSON.parse(line)
    } catch {
      continue
    }
    if (!rec || typeof rec !== 'object') continue

    if (rec.__op === 'clear') {
      msgMap.clear()
      opCount++
    } else if (rec.__op === 'delete' && rec.id) {
      msgMap.delete(rec.id)
      opCount++
    } else if (rec.__op === 'patch' && rec.id && rec.patch && typeof rec.patch === 'object') {
      const existing = msgMap.get(rec.id)
      if (existing) {
        Object.assign(existing, rec.patch)
      }
      opCount++
    } else if (rec.__op === 'read_ack') {
      const targetIds = Array.isArray(rec.messageIds) && rec.messageIds.length > 0 ? new Set(rec.messageIds) : null
      for (const m of msgMap.values()) {
        if (m.senderId === rec.senderId && !m.recalled && m.msgType !== 'system') {
          if (targetIds && !targetIds.has(m.id)) continue
          if (!Array.isArray(m.readBy)) m.readBy = []
          if (rec.readerId && !m.readBy.includes(rec.readerId)) {
            m.readBy.push(rec.readerId)
          }
          m.status = 'read'
        }
      }
      opCount++
    } else if (rec.id) {
      msgMap.set(rec.id, rec)
    }
  }

  const messages = Array.from(msgMap.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
  return { messages, opCount }
}

function writeCompactedSessionFile(filePath, messages) {
  const lines = messages.map((m) => JSON.stringify(m)).join('\n')
  atomicWriteText(filePath, lines ? `${lines}\n` : '')
}

function readMetaFromDirs(candidateDirs = []) {
  let best = null
  let bestDir = ''
  let bestTs = -1

  for (const dir of candidateDirs) {
    if (!dir) continue
    const primary = getMetaPath(dir)
    const backup = `${primary}.bak`
    for (const file of [primary, backup]) {
      try {
        if (!fs.existsSync(file)) continue
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
        if (!parsed || typeof parsed !== 'object') continue
        const hasHist = Array.isArray(parsed.sessions) && parsed.sessions.length > 0
        const bestHasHist = best && Array.isArray(best.sessions) && best.sessions.length > 0
        const ts = Number(parsed.savedAt) || fs.statSync(file).mtimeMs || 0
        if (!best || (hasHist && !bestHasHist) || (hasHist === bestHasHist && ts > bestTs)) {
          best = parsed
          bestDir = dir
          bestTs = ts
        }
        break
      } catch {
        // ignore
      }
    }
  }
  return { meta: best, sourceDir: bestDir }
}

function hasMetaHistory(meta) {
  return Boolean(meta && Array.isArray(meta.sessions) && meta.sessions.length > 0)
}

function writeMetaToDir(dir, meta, forceEmpty = false) {
  const file = getMetaPath(dir)
  try {
    fs.mkdirSync(dir, { recursive: true })
    if (!forceEmpty && !hasMetaHistory(meta) && fs.existsSync(file)) {
      try {
        const existing = JSON.parse(fs.readFileSync(file, 'utf8'))
        if (hasMetaHistory(existing)) {
          return { ok: true, skippedEmpty: true, error: '' }
        }
      } catch {
        // allow overwrite if corrupt
      }
    }
    atomicWriteText(file, JSON.stringify(meta))
    return { ok: true, skippedEmpty: false, error: '' }
  } catch (err) {
    return { ok: false, skippedEmpty: false, error: err?.message || String(err) }
  }
}

function migrateLegacySnapshotToV2(legacyObj, targetDirs = []) {
  if (!legacyObj || typeof legacyObj !== 'object') return false
  const meta = {
    version: 2,
    savedAt: Number(legacyObj.savedAt) || Date.now(),
    profile: legacyObj.profile || null,
    contacts: Array.isArray(legacyObj.contacts) ? legacyObj.contacts : [],
    sessions: Array.isArray(legacyObj.sessions) ? legacyObj.sessions : [],
    favoriteStickers: Array.isArray(legacyObj.favoriteStickers) ? legacyObj.favoriteStickers : []
  }
  externalizeMetaMediaInPlace(meta, targetDirs)

  const uniqueDirs = Array.from(new Set(targetDirs.filter(Boolean).map((d) => path.resolve(d))))
  const msgsBySession = legacyObj.messagesBySession && typeof legacyObj.messagesBySession === 'object'
    ? legacyObj.messagesBySession
    : {}

  for (const [sid, list] of Object.entries(msgsBySession)) {
    if (!Array.isArray(list) || list.length === 0) continue
    const extList = list.map((m) => externalizeMessageMediaInPlace({ ...m }, uniqueDirs))
    const fileName = getSessionFileName(sid)
    for (const dir of uniqueDirs) {
      try {
        writeCompactedSessionFile(path.join(getSessionsDir(dir), fileName), extList)
      } catch {
        // ignore secondary dir failure
      }
    }
  }

  for (const dir of uniqueDirs) {
    writeMetaToDir(dir, meta, Boolean(legacyObj.forceEmpty))
  }
  return true
}

function migrateLegacyFilesIfPresent(candidateDirs = [], loadLegacyFn) {
  const uniqueDirs = Array.from(new Set(candidateDirs.filter(Boolean).map((d) => path.resolve(d))))
  const { meta } = readMetaFromDirs(uniqueDirs)
  if (meta) return false

  if (typeof loadLegacyFn !== 'function') return false
  const legacyObj = loadLegacyFn()
  if (!legacyObj) return false

  migrateLegacySnapshotToV2(legacyObj, uniqueDirs.slice(0, 2))

  // Rename legacy chat-store.json -> chat-store.json.v1.migrated so it stays backed up but is never parsed again
  for (const dir of uniqueDirs) {
    const legacyFile = path.join(dir, 'chat-store.json')
    try {
      if (fs.existsSync(legacyFile)) {
        const dest = path.join(dir, 'chat-store.json.v1.migrated')
        if (!fs.existsSync(dest)) {
          fs.renameSync(legacyFile, dest)
        }
      }
    } catch {
      // ignore rename lock
    }
  }
  return true
}

function loadChatStoreV2({ primaryDir, fallbackDir, scanDirs = [], loadLegacyFn, tailLimit = 60 } = {}) {
  const uniqueDirs = Array.from(
    new Set([primaryDir, fallbackDir, ...scanDirs].filter(Boolean).map((d) => path.resolve(d)))
  )

  migrateLegacyFilesIfPresent(uniqueDirs, loadLegacyFn)

  const { meta, sourceDir } = readMetaFromDirs(uniqueDirs)
  if (!meta) {
    return null
  }

  // Re-anchor externalized media if meta came from an older read
  const mediaDirs = uniqueDirs
  externalizeMetaMediaInPlace(meta, [primaryDir, fallbackDir])

  const sessionDirsToCheck = Array.from(new Set([primaryDir, sourceDir, fallbackDir].filter(Boolean)))
  const recentMessagesBySession = {}
  const sessionHistoryMeta = {}

  const sessionIds = new Set((Array.isArray(meta.sessions) ? meta.sessions : []).map((s) => s?.id).filter(Boolean))
  // Also include any orphaned session files referenced on disk
  for (const sDir of sessionDirsToCheck) {
    const dirPath = getSessionsDir(sDir)
    try {
      if (!fs.existsSync(dirPath)) continue
      for (const file of fs.readdirSync(dirPath)) {
        if (!file.endsWith('.jsonl')) continue
        // Parse quick metadata or match against known sessions
        const full = path.join(dirPath, file)
        const { messages, opCount } = parseSessionJsonlFile(full)
        if (messages.length === 0) continue
        const sid = messages[0].sessionId || file
        if (recentMessagesBySession[sid]) continue
        sessionIds.delete(sid)
        externalizeAndCompactIfNeeded(full, messages, opCount, mediaDirs)
        const totalCount = messages.length
        const start = Math.max(0, totalCount - tailLimit)
        recentMessagesBySession[sid] = messages.slice(start)
        sessionHistoryMeta[sid] = {
          totalCount,
          hasMore: start > 0
        }
      }
    } catch {
      // ignore
    }
  }

  for (const sid of sessionIds) {
    recentMessagesBySession[sid] = recentMessagesBySession[sid] || []
    sessionHistoryMeta[sid] = sessionHistoryMeta[sid] || { totalCount: 0, hasMore: false }
  }

  return {
    version: 2,
    meta,
    recentMessagesBySession,
    sessionHistoryMeta
  }
}

function externalizeAndCompactIfNeeded(filePath, messages, opCount, mediaDirs) {
  let modified = false
  for (const m of messages) {
    const before = m.content
    externalizeMessageMediaInPlace(m, mediaDirs)
    if (m.content !== before) modified = true
  }
  if (modified || opCount >= 40) {
    try {
      writeCompactedSessionFile(filePath, messages)
    } catch {
      // ignore compaction error on read
    }
  }
}

function loadSessionOlderMessages({ primaryDir, fallbackDir, sessionId, loadedCount = 0, limit = 80 } = {}) {
  if (!sessionId) return { messages: [], totalCount: 0, hasMore: false }
  const fileName = getSessionFileName(sessionId)
  const dirs = Array.from(new Set([primaryDir, fallbackDir].filter(Boolean)))
  for (const dir of dirs) {
    const full = path.join(getSessionsDir(dir), fileName)
    if (!fs.existsSync(full)) continue
    const { messages } = parseSessionJsonlFile(full)
    const totalCount = messages.length
    const end = Math.max(0, totalCount - Math.max(0, Number(loadedCount) || 0))
    const start = Math.max(0, end - limit)
    return {
      messages: messages.slice(start, end),
      totalCount,
      hasMore: start > 0
    }
  }
  return { messages: [], totalCount: 0, hasMore: false }
}

function applyPersistDelta({ primaryDir, fallbackDir, delta = {} } = {}) {
  const dirs = Array.from(new Set([primaryDir, fallbackDir].filter(Boolean).map((d) => path.resolve(d))))
  const mediaDirs = dirs
  const errors = []

  // Group JSONL lines per sessionId so we open/append each session file once per batch
  const linesBySession = new Map()
  const pushLine = (sessionId, record) => {
    if (!sessionId) return
    if (!linesBySession.has(sessionId)) linesBySession.set(sessionId, [])
    linesBySession.get(sessionId).push(JSON.stringify(record))
  }

  if (delta.resetAll) {
    for (const dir of dirs) {
      try {
        const sDir = getSessionsDir(dir)
        if (fs.existsSync(sDir)) {
          fs.rmSync(sDir, { recursive: true, force: true })
        }
      } catch {
        // ignore
      }
    }
  }
  if (Array.isArray(delta.clearSessions)) {
    for (const sid of delta.clearSessions) {
      pushLine(sid, { __op: 'clear' })
    }
  }
  if (Array.isArray(delta.appends)) {
    for (const entry of delta.appends) {
      if (!entry?.sessionId || !entry?.msg) continue
      const cleanMsg = externalizeMessageMediaInPlace({ ...entry.msg }, mediaDirs)
      pushLine(entry.sessionId, cleanMsg)
    }
  }
  if (Array.isArray(delta.patches)) {
    for (const entry of delta.patches) {
      if (!entry?.sessionId || !entry?.id || !entry?.patch) continue
      const cleanPatch = externalizeMessageMediaInPlace({ ...entry.patch }, mediaDirs)
      pushLine(entry.sessionId, { __op: 'patch', id: entry.id, patch: cleanPatch })
    }
  }
  if (Array.isArray(delta.readAcks)) {
    for (const ack of delta.readAcks) {
      if (!ack?.sessionId) continue
      pushLine(ack.sessionId, {
        __op: 'read_ack',
        senderId: ack.senderId || '',
        readerId: ack.readerId || '',
        messageIds: Array.isArray(ack.messageIds) ? ack.messageIds : []
      })
    }
  }
  if (Array.isArray(delta.deletes)) {
    for (const del of delta.deletes) {
      if (!del?.sessionId || !del?.id) continue
      pushLine(del.sessionId, { __op: 'delete', id: del.id })
    }
  }

  if (delta.replaceSessions && typeof delta.replaceSessions === 'object') {
    for (const [sid, list] of Object.entries(delta.replaceSessions)) {
      if (!sid || !Array.isArray(list)) continue
      const extList = list.map((m) => externalizeMessageMediaInPlace({ ...m }, mediaDirs))
      const fileName = getSessionFileName(sid)
      for (const dir of dirs) {
        try {
          writeCompactedSessionFile(path.join(getSessionsDir(dir), fileName), extList)
        } catch (err) {
          errors.push(err?.message || String(err))
        }
      }
    }
  }

  for (const [sid, lineArr] of linesBySession.entries()) {
    if (lineArr.length === 0) continue
    const chunk = `${lineArr.join('\n')}\n`
    const fileName = getSessionFileName(sid)
    for (const dir of dirs) {
      try {
        const sDir = getSessionsDir(dir)
        fs.mkdirSync(sDir, { recursive: true })
        fs.appendFileSync(path.join(sDir, fileName), chunk, 'utf8')
      } catch (err) {
        errors.push(err?.message || String(err))
      }
    }
  }

  let primaryMetaRes = { ok: true, skippedEmpty: false, error: '' }
  let fallbackMetaRes = { ok: true, skippedEmpty: false, error: '' }
  if (delta.meta && typeof delta.meta === 'object') {
    const cleanMeta = externalizeMetaMediaInPlace(
      {
        version: 2,
        savedAt: Number(delta.meta.savedAt) || Date.now(),
        profile: delta.meta.profile || null,
        contacts: Array.isArray(delta.meta.contacts) ? delta.meta.contacts : [],
        sessions: Array.isArray(delta.meta.sessions) ? delta.meta.sessions : [],
        favoriteStickers: Array.isArray(delta.meta.favoriteStickers) ? delta.meta.favoriteStickers : []
      },
      mediaDirs
    )
    primaryMetaRes = writeMetaToDir(dirs[0], cleanMeta, Boolean(delta.forceEmpty))
    fallbackMetaRes = dirs[1]
      ? writeMetaToDir(dirs[1], cleanMeta, Boolean(delta.forceEmpty))
      : primaryMetaRes
  }

  return {
    ok: (primaryMetaRes.ok || fallbackMetaRes.ok) && errors.length === 0,
    savedAt: Date.now(),
    primaryPath: getMetaPath(dirs[0]),
    fallbackPath: dirs[1] ? getMetaPath(dirs[1]) : getMetaPath(dirs[0]),
    primaryOk: primaryMetaRes.ok,
    fallbackOk: fallbackMetaRes.ok,
    primaryError: primaryMetaRes.error || errors[0] || '',
    fallbackError: fallbackMetaRes.error || '',
    skippedEmpty: Boolean(primaryMetaRes.skippedEmpty && fallbackMetaRes.skippedEmpty)
  }
}

function exportFullChatStoreV2({ primaryDir, fallbackDir, hydrateMedia = true } = {}) {
  const dirs = Array.from(new Set([primaryDir, fallbackDir].filter(Boolean)))
  const { meta, sourceDir } = readMetaFromDirs(dirs)
  if (!meta) return null

  const outMeta = hydrateMedia ? hydrateObjectMediaClone(meta, dirs) : meta
  const messagesBySession = {}
  const sessionDirs = Array.from(new Set([primaryDir, sourceDir, fallbackDir].filter(Boolean)))
  for (const dir of sessionDirs) {
    const sDir = getSessionsDir(dir)
    if (!fs.existsSync(sDir)) continue
    for (const file of fs.readdirSync(sDir)) {
      if (!file.endsWith('.jsonl')) continue
      const { messages } = parseSessionJsonlFile(path.join(sDir, file))
      if (messages.length === 0) continue
      const sid = messages[0].sessionId || file
      if (messagesBySession[sid]) continue
      messagesBySession[sid] = hydrateMedia
        ? messages.map((m) => hydrateObjectMediaClone(m, dirs))
        : messages
    }
  }
  return {
    savedAt: Number(meta.savedAt) || Date.now(),
    profile: outMeta.profile || null,
    contacts: Array.isArray(outMeta.contacts) ? outMeta.contacts : [],
    sessions: Array.isArray(outMeta.sessions) ? outMeta.sessions : [],
    messagesBySession,
    favoriteStickers: Array.isArray(outMeta.favoriteStickers) ? outMeta.favoriteStickers : []
  }
}

function getStorageV2Stats(dir) {
  let totalBytes = 0
  let fileCount = 0
  const metaFile = getMetaPath(dir)
  const sessionsDir = getSessionsDir(dir)
  const mediaDir = getMediaDir(dir)
  let exists = false
  let latestMtime = 0

  const addFile = (f) => {
    try {
      if (!fs.existsSync(f)) return
      const st = fs.statSync(f)
      if (st.isFile()) {
        exists = true
        totalBytes += st.size
        fileCount++
        if (st.mtimeMs > latestMtime) latestMtime = st.mtimeMs
      }
    } catch {
      // ignore
    }
  }

  addFile(metaFile)
  for (const sub of [sessionsDir, mediaDir]) {
    try {
      if (!fs.existsSync(sub)) continue
      for (const name of fs.readdirSync(sub)) {
        addFile(path.join(sub, name))
      }
    } catch {
      // ignore
    }
  }
  return { path: dir, exists, size: totalBytes, fileCount, mtimeMs: latestMtime }
}

function listAllChatFiles({ primaryDir, fallbackDir, scanDirs = [] } = {}) {
  const uniqueDirs = Array.from(
    new Set([primaryDir, fallbackDir, ...scanDirs].filter(Boolean).map((d) => path.resolve(d)))
  )
  const { meta, sourceDir } = readMetaFromDirs(uniqueDirs)
  const sessionMap = new Map()
  const contactMap = new Map()
  if (meta && Array.isArray(meta.contacts)) {
    for (const c of meta.contacts) {
      if (c?.id) {
        contactMap.set(c.id, {
          name: c.name || c.id,
          avatar: c.avatar || '',
          avatarColor: c.avatarColor || '',
          isKnown: true,
          isSelf: false
        })
      }
    }
  }
  if (meta?.currentUser?.id) {
    contactMap.set(meta.currentUser.id, {
      name: meta.currentUser.name || '我',
      avatar: meta.currentUser.avatar || '',
      avatarColor: meta.currentUser.avatarColor || '',
      isKnown: true,
      isSelf: true
    })
  }
  if (meta && Array.isArray(meta.sessions)) {
    for (const s of meta.sessions) {
      if (s?.id) {
        const peerId = s.peerId || (Array.isArray(s.members) ? s.members.find((id) => id !== meta?.currentUser?.id) : '')
        const peerInfo = peerId ? contactMap.get(peerId) : null
        sessionMap.set(s.id, {
          name: s.name || peerInfo?.name || s.id,
          type: s.type || 'dm',
          avatar: s.avatar || peerInfo?.avatar || '',
          avatarColor: s.avatarColor || peerInfo?.avatarColor || ''
        })
      }
    }
  }

  const sessionDirsToCheck = Array.from(new Set([primaryDir, sourceDir, fallbackDir].filter(Boolean)))
  const seenSessions = new Set()
  const seenKeys = new Set()
  const files = []

  const checkExists = (p) => {
    if (!p || typeof p !== 'string') return false
    try {
      return fs.existsSync(p)
    } catch {
      return false
    }
  }

  for (const sDir of sessionDirsToCheck) {
    const dirPath = getSessionsDir(sDir)
    try {
      if (!fs.existsSync(dirPath)) continue
      for (const file of fs.readdirSync(dirPath)) {
        if (!file.endsWith('.jsonl')) continue
        const full = path.join(dirPath, file)
        const { messages } = parseSessionJsonlFile(full)
        if (messages.length === 0) continue
        const sid = messages[0].sessionId || file.replace(/\.jsonl$/, '')
        if (seenSessions.has(sid)) continue
        seenSessions.add(sid)

        const sessInfo = sessionMap.get(sid)
        for (const m of messages) {
          if (!m || m.recalled) continue
          if (m.msgType !== 'file') continue
          const fileName = m.fileName || '未命名文件'
          const localPath = m.savedLocalPath || m.filePath || ''
          const ts = Number(m.timestamp) || 0
          const dedupKey = m.id || `${sid}_${fileName}_${ts}`
          if (seenKeys.has(dedupKey)) continue
          seenKeys.add(dedupKey)

          const senderInfo = contactMap.get(m.senderId)
          const senderName = m.senderName || senderInfo?.name || '未知联系人'
          files.push({
            id: m.id || dedupKey,
            fileName,
            fileSize: Number(m.fileSize) || 0,
            mimeType: m.mimeType || '',
            senderId: m.senderId || '',
            senderName,
            senderAvatar: senderInfo?.avatar || '',
            senderAvatarColor: senderInfo?.avatarColor || '',
            senderKnown: Boolean(senderInfo?.isKnown),
            senderIsSelf: Boolean(senderInfo?.isSelf),
            sessionId: m.sessionId || sid,
            sessionName: sessInfo?.name || senderName || '会话',
            sessionType: sessInfo?.type || 'dm',
            sessionAvatar: sessInfo?.avatar || (sessInfo?.type !== 'group' ? senderInfo?.avatar || '' : ''),
            sessionAvatarColor: sessInfo?.avatarColor || (sessInfo?.type !== 'group' ? senderInfo?.avatarColor || '' : ''),
            timestamp: ts,
            localPath,
            exists: checkExists(localPath),
            fileUrl: m.fileUrl || '',
            source: 'chat'
          })
        }
      }
    } catch {
      // ignore
    }
  }

  if (meta && meta.groupFiles && typeof meta.groupFiles === 'object') {
    for (const [sid, list] of Object.entries(meta.groupFiles)) {
      if (!Array.isArray(list)) continue
      const sessInfo = sessionMap.get(sid)
      for (const gf of list) {
        if (!gf) continue
        const fileName = gf.fileName || gf.name || '群文件'
        const ts = Number(gf.timestamp || gf.uploadedAt) || 0
        const dedupKey = gf.id || gf.fileId || `${sid}_${fileName}_${ts}`
        if (seenKeys.has(dedupKey)) continue
        seenKeys.add(dedupKey)
        const localPath = gf.savedLocalPath || gf.filePath || ''
        const uploaderInfo = contactMap.get(gf.uploaderId)
        const senderName = gf.uploaderName || gf.senderName || uploaderInfo?.name || '群成员'
        files.push({
          id: gf.id || dedupKey,
          fileName,
          fileSize: Number(gf.fileSize || gf.size) || 0,
          mimeType: gf.mimeType || '',
          senderId: gf.uploaderId || '',
          senderName,
          senderAvatar: uploaderInfo?.avatar || '',
          senderAvatarColor: uploaderInfo?.avatarColor || '',
          senderKnown: Boolean(uploaderInfo?.isKnown),
          senderIsSelf: Boolean(uploaderInfo?.isSelf),
          sessionId: sid,
          sessionName: sessInfo?.name || '群聊',
          sessionType: sessInfo?.type || 'group',
          sessionAvatar: sessInfo?.avatar || '',
          sessionAvatarColor: sessInfo?.avatarColor || '',
          timestamp: ts,
          localPath,
          exists: checkExists(localPath),
          fileUrl: gf.fileUrl || '',
          source: 'groupFile'
        })
      }
    }
  }

  files.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
  return { files, total: files.length }
}

module.exports = {
  MEDIA_SCHEME,
  getSessionFileName,
  getMetaPath,
  getSessionsDir,
  getMediaDir,
  isMediaUrl,
  resolveMediaFilePath,
  externalizeDataUrl,
  externalizeMessageMediaInPlace,
  externalizeMetaMediaInPlace,
  hydrateMediaUrl,
  hydrateObjectMediaClone,
  loadChatStoreV2,
  loadSessionOlderMessages,
  applyPersistDelta,
  exportFullChatStoreV2,
  migrateLegacySnapshotToV2,
  getStorageV2Stats,
  listAllChatFiles
}
