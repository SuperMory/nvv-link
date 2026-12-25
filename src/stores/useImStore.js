import { reactive, computed, watch } from 'vue'
import { dbGet, dbSet, dbDelete, dbClearAll } from '../utils/db'
import { createMockState } from '../services/mockData'
import { imClient } from '../services/imClient'
import { isNativeElinkUser, sortContactsByElinkAndAlpha } from '../utils/contacts'
import { isVersionOlderThan } from '../utils/version'
import { applyThemeMode, getStoredThemeMode, normalizeThemeMode } from '../utils/theme'
import { formatEmojiPreviewText } from '../utils/colorEmojis'
import { formatBackupStamp } from '../utils/time'
import { t, translateToast, currentLocale } from '../utils/i18n'

const STORAGE_KEYS = {
  PROFILE: 'nvv_profile_v2',
  SESSIONS: 'nvv_sessions_v2',
  MESSAGES: 'nvv_messages_v2',
  MOCK_SESSIONS: 'nvv_mock_sessions_v2',
  MOCK_MESSAGES: 'nvv_mock_messages_v2',
  CONTACTS: 'nvv_contacts_v2',
  STICKERS: 'nvv_stickers_v2'
}

const isElectronEnv = typeof window !== 'undefined' && !!window.electronAPI?.isElectron
const isChatPopoutWindow =
  typeof window !== 'undefined' &&
  typeof window.location?.search === 'string' &&
  new URLSearchParams(window.location.search).get('window') === 'chat'

const defaultHost =
  typeof window !== 'undefined' && window.location?.hostname && window.location.protocol !== 'file:'
    ? window.location.hostname
    : '127.0.0.1'

function toPlainData(val) {
  if (val === null || val === undefined || typeof val !== 'object') return val
  return JSON.parse(JSON.stringify(val))
}

function generateUniqueUserId() {
  return `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

const state = reactive({
  initialized: false,
  initProgress: 0,
  initStage: '正在准备初始化...',
  initTimedOut: false,
  initError: '',
  persistenceDiag: null,
  onboarded: true,
  showOnboarding: false,
  mode: isElectronEnv ? 'lan' : 'mock', // 'lan' (serverless P2P) | 'live' (WS server) | 'mock' (demo)
  connectionStatus: isElectronEnv ? 'lan' : 'mock', // 'lan' | 'mock' | 'connected' | 'connecting' | 'reconnecting' | 'disconnected'
  serverUrl: `ws://${defaultHost}:3001`,

  activeNav: 'messages', // 'messages' | 'contacts'
  searchQuery: '',
  activeSessionId: null,
  selectedContactId: null,

  currentUser: {
    id: generateUniqueUserId(),
    name: '本机用户',
    empId: 'E1001',
    dept: '内网终端',
    bio: '',
    nudgeSuffix: '',
    ip: '127.0.0.1',
    status: 'online',
    avatarColor: '#2F7CF6',
    avatar: '',
    appVersion: ''
  },

  contacts: [],
  contactRemarks: {},
  deletedContactIds: [],
  autoDeleteInactiveFriends: false,
  autoDeleteInactiveDays: 30,
  sessions: [],
  popoutSessionIds: [],
  messagesBySession: {},
  sessionHistoryMeta: {},
  draftsBySession: {},
  typingBySession: {},
  enableTypingIndicator: true,
  enableRemoteAssistReceive: true,

  // Modals & drawers & lock
  showCreateChatModal: false,
  createChatPreset: 'group', // 'group' | 'add-to-session'
  showSettingsModal: false,
  settingsTab: 'system',
  showSponsorModal: false,
  sponsorModalTab: 'sponsor', // 'opensource' | 'sponsor'
  showChatFilesModal: false,
  navPanelItems: ['status', 'refresh', 'lock'],
  themeMode: getStoredThemeMode(),
  keepWindowOnScreenshot: true,
  remoteSession: {
    status: 'idle',
    role: null,
    sessionId: '',
    peerId: '',
    peerName: '',
    allowControl: false,
    incomingRequest: null
  },
  profileModalUser: null,
  forwardTargetMsg: null,
  forwardTargetMsgs: [],
  forwardMode: 'individual', // 'individual' | 'merged'
  viewingForwardMsg: null,
  portConflictInfo: null,
  lastShakenAt: 0,
  lanPolls: loadInitialLanPolls(),
  lastNudgeTs: 0,
  lastNudgeTargetName: '',
  lastNudgeTargetId: '',
  lastNudgeSessionId: '',
  pendingNudgeBySession: {},
  scrollToBottomRequest: { sessionId: '', ts: 0 },
  showHistoryDrawer: false,
  favoriteStickers: [],
  previewImageUrl: '',
  pendingImages: [],
  pendingFiles: [],
  isLocked: false,
  lockPassword: '',
  toastMessage: '',
  isMaximized: false,
  updateInfo: null,
  showUpdateModal: false,
  ignoredUpdateVersion: '',
  autoCheckUpdate: true
})

let toastTimer = null
let listenersBound = false

let currentPopoutActionSessionId = ''

function showToast(msg) {
  const translated = translateToast(msg)
  if (!isChatPopoutWindow && currentPopoutActionSessionId && activePopoutSessions.has(currentPopoutActionSessionId)) {
    window.electronAPI?.syncChatPopoutState?.({
      sessionId: currentPopoutActionSessionId,
      patch: { toast: { message: translated, ts: Date.now() } }
    })
    return
  }
  state.toastMessage = translated
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    state.toastMessage = ''
  }, 2600)
}

function isSelfIp(ip) {
  if (!ip) return false
  return ip === '127.0.0.1' || (state.currentUser.ip && ip === state.currentUser.ip)
}

function getContactById(id) {
  return state.contacts.find((c) => c.id === id) || null
}

function getContactDisplayName(contactOrId, fallback = '') {
  if (!contactOrId) return fallback
  const id = typeof contactOrId === 'object' ? contactOrId.id : contactOrId
  if (id && id === state.currentUser.id) {
    return state.currentUser.name
  }
  const remark = id ? String(state.contactRemarks?.[id] || '').trim() : ''
  if (remark) return remark
  if (typeof contactOrId === 'object') {
    return contactOrId.name || fallback || contactOrId.id || ''
  }
  return getContactById(id)?.name || fallback || id || ''
}

function setContactRemark(contactId, remark) {
  if (!contactId || contactId === state.currentUser.id) return
  const trimmed = String(remark || '').trim()
  if (trimmed) {
    state.contactRemarks[contactId] = trimmed
  } else {
    delete state.contactRemarks[contactId]
  }
  const contact = getContactById(contactId)
  const displayName = getContactDisplayName(contact || contactId)
  for (const s of state.sessions) {
    if (s.type === 'dm' && ((s.memberIds || []).includes(contactId) || (contact?.ip && s.peerIp === contact.ip))) {
      s.name = displayName
    }
  }
  persistAll()
  showToast(trimmed ? `已将备注修改为「${trimmed}」` : '已清除好友备注')
}

function deleteFriend(contactId, { deleteDmSession = true } = {}) {
  if (!contactId || contactId === state.currentUser.id) return false
  const contact = getContactById(contactId)
  const contactIp = contact?.ip || ''
  state.contacts = state.contacts.filter((c) => c.id !== contactId)
  if (state.selectedContactId === contactId) {
    state.selectedContactId = null
  }
  if (state.contactRemarks && state.contactRemarks[contactId] !== undefined) {
    delete state.contactRemarks[contactId]
  }
  if (!Array.isArray(state.deletedContactIds)) {
    state.deletedContactIds = []
  }
  if (!state.deletedContactIds.includes(contactId)) {
    state.deletedContactIds.push(contactId)
  }
  if (deleteDmSession) {
    const dmSession = findExistingDmSession(contactId, contactIp)
    if (dmSession) {
      state.sessions = state.sessions.filter((x) => x.id !== dmSession.id)
      delete state.messagesBySession[dmSession.id]
      recordSessionClear(dmSession.id)
      if (state.activeSessionId === dmSession.id) {
        state.activeSessionId = null
      }
    }
  }
  persistAll()
  showToast(`已删除好友「${contact?.name || contactId}」`)
  return true
}

function pruneInactiveContacts() {
  if (!state.autoDeleteInactiveFriends) return 0
  const days = Math.max(1, Math.min(3650, Number(state.autoDeleteInactiveDays) || 30))
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
  const before = state.contacts.length
  state.contacts = state.contacts.filter((c) => {
    if (!c || c.id === state.currentUser.id || c.online) return true
    const lastSeen = Number(c.lastSeenAt || c.lastSeen) || 0
    if (!lastSeen) return true
    return lastSeen >= cutoff
  })
  const removed = before - state.contacts.length
  if (removed > 0) {
    persistAll()
  }
  return removed
}

function getPeerForDm(session) {
  if (!session || session.type !== 'dm') return null
  const members = session.memberIds || []
  const peerId =
    members.find((id) => id !== state.currentUser.id && (getContactById(id) || String(id).startsWith('ipmsg-'))) ||
    members.find((id) => id !== state.currentUser.id)
  const direct = getContactById(peerId)
  const rawTargetIp = direct?.ip || (!isSelfIp(session.peerIp) ? session.peerIp : '') || (String(peerId || '').startsWith('ipmsg-') ? String(peerId).slice(6) : '')
  const targetIp = isSelfIp(rawTargetIp) ? '' : rawTargetIp
  // Always prefer an online native LAN ELink peer on the same IP over an ipmsg- fallback
  if (targetIp) {
    const onlineNative = state.contacts.find(
      (c) => c.id !== state.currentUser.id && c.ip === targetIp && c.online && !String(c.id).startsWith('ipmsg-')
    )
    if (onlineNative) return onlineNative
  }
  if (direct) return direct
  if (targetIp) {
    return state.contacts.find((c) => c.id !== state.currentUser.id && c.ip === targetIp) || null
  }
  return null
}

function findExistingDmSession(peerId, peerIp = '') {
  if (!peerId && !peerIp) return null
  const validIp = peerIp && !isSelfIp(peerIp) ? peerIp : ''
  return (
    state.sessions.find((s) => {
      if (s.type !== 'dm') return false
      if (peerId && (s.memberIds || []).includes(peerId)) return true
      if (validIp) {
        if (s.peerIp === validIp && !isSelfIp(s.peerIp)) return true
        if ((s.memberIds || []).some((id) => id === `ipmsg-${validIp}` || getContactById(id)?.ip === validIp)) {
          return true
        }
      }
      return false
    }) || null
  )
}

function deduplicateDmSessions() {
  const seenKeyToSession = new Map()
  const kept = []
  for (const s of state.sessions) {
    if (s.type !== 'dm') {
      kept.push(s)
      continue
    }
    if (isSelfIp(s.peerIp)) {
      s.peerIp = ''
    }
    const peer = getPeerForDm(s)
    const peerId = peer?.id || (s.memberIds || []).find((id) => id !== state.currentUser.id) || ''
    const rawPeerIp = peer?.ip || s.peerIp || (String(peerId).startsWith('ipmsg-') ? String(peerId).slice(6) : '')
    const peerIp = isSelfIp(rawPeerIp) ? '' : rawPeerIp
    const dedupKey = peerIp ? `ip:${peerIp}` : peerId ? `id:${peerId}` : `sid:${s.id}`

    if (peer) s.name = getContactDisplayName(peer)
    if (peerIp) s.peerIp = peerIp
    if (peerId && !(s.memberIds || []).includes(state.currentUser.id)) {
      s.memberIds = [state.currentUser.id, peerId]
    }

    const existing = seenKeyToSession.get(dedupKey)
    if (!existing) {
      seenKeyToSession.set(dedupKey, s)
      kept.push(s)
    } else {
      // Merge messages into existing session
      const targetMsgs = state.messagesBySession[existing.id] || []
      const extraMsgs = state.messagesBySession[s.id] || []
      for (const m of extraMsgs) {
        if (!targetMsgs.some((x) => x.id === m.id)) {
          targetMsgs.push({ ...m, sessionId: existing.id })
        }
      }
      targetMsgs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
      state.messagesBySession[existing.id] = targetMsgs
      delete state.messagesBySession[s.id]
      recordSessionReplace(existing.id)
      recordSessionClear(s.id)
      existing.unreadCount = (existing.unreadCount || 0) + (s.unreadCount || 0)
      existing.updatedAt = Math.max(existing.updatedAt || 0, s.updatedAt || 0)
      if (!existing.name && s.name) existing.name = s.name
      if (state.activeSessionId === s.id) {
        state.activeSessionId = existing.id
      }
    }
  }
  state.sessions = kept
}

function getSessionTitle(session) {
  if (!session) return ''
  if (session.type === 'group') {
    return session.name || '内网群聊'
  }
  const peer = getPeerForDm(session)
  if (peer) return getContactDisplayName(peer)
  const peerId = (session.memberIds || []).find((id) => id !== state.currentUser.id)
  if (peerId && state.contactRemarks?.[peerId]) {
    return state.contactRemarks[peerId]
  }
  return session.name || '内网同事'
}

function getSenderDisplayName(msg) {
  if (!msg) return ''
  if (msg.senderId === state.currentUser.id) {
    return `${state.currentUser.name} (我)`
  }
  const contact = getContactById(msg.senderId)
  return getContactDisplayName(contact || msg.senderId, msg.senderName || '内网同事')
}

function getSessionMessages(sessionId) {
  return state.messagesBySession[sessionId] || []
}

function getLastMessage(sessionId) {
  const list = state.messagesBySession[sessionId] || []
  return list.length > 0 ? list[list.length - 1] : null
}

function getMessagePreview(msg, session) {
  if (!msg) return ''
  if (msg.recalled) {
    return msg.senderId === state.currentUser.id
      ? '你撤回了一条消息'
      : `${msg.recalledBy || getSenderDisplayName(msg)}撤回了一条消息`
  }
  if (msg.msgType === 'system') {
    const txt = String(msg.content || '')
    if (currentLocale.value === 'en-US' && txt.endsWith(' 发起了群聊')) {
      return `${txt.slice(0, -' 发起了群聊'.length)} started a group chat`
    }
    return txt
  }
  if (msg.msgType === 'shake') {
    const who = msg.senderId === state.currentUser.id ? (currentLocale.value === 'en-US' ? 'You' : '你') : getSenderDisplayName(msg)
    return currentLocale.value === 'en-US' ? `${who} sent a window shake` : `${who} 发送了窗口抖动`
  }
  const prefix =
    session?.type === 'group' && msg.senderId !== state.currentUser.id
      ? `${getSenderDisplayName(msg)}: `
      : ''
  if (msg.isSticker) return `${prefix}[自定义表情]`
  if (msg.msgType === 'image') return `${prefix}[图片]`
  if (msg.msgType === 'mixed') {
    const count = Array.isArray(msg.images) ? msg.images.length : 0
    const imgTag = count > 1 ? `[${count}张图片]` : '[图片]'
    const textPreview = msg.content ? formatEmojiPreviewText(msg.content) : ''
    return textPreview ? `${prefix}${imgTag} ${textPreview}` : `${prefix}${imgTag}`
  }
  if (msg.msgType === 'file') {
    const textPreview = msg.content ? ` ${formatEmojiPreviewText(msg.content)}` : ''
    return `${prefix}[文件] ${msg.fileName || ''}${textPreview}`
  }
  if (msg.msgType === 'forward') return `${prefix}[聊天记录] ${msg.forwardTitle || msg.content || ''}`
  return `${prefix}${formatEmojiPreviewText(msg.content)}`
}

async function externalizeUrlIfElectron(dataUrl) {
  if (
    typeof dataUrl === 'string' &&
    dataUrl.startsWith('data:') &&
    dataUrl.length > 1024 &&
    typeof window !== 'undefined' &&
    window.electronAPI?.externalizeMedia
  ) {
    try {
      return await window.electronAPI.externalizeMedia(dataUrl)
    } catch {
      return dataUrl
    }
  }
  return dataUrl
}

function addPendingImage({ dataUrl, fileName = '', mimeType = 'image/png' } = {}) {
  if (!dataUrl || typeof dataUrl !== 'string') return
  const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const entry = reactive({
    id,
    dataUrl,
    fileName: fileName || `image-${Date.now()}.png`,
    mimeType: mimeType || 'image/png'
  })
  state.pendingImages.push(entry)
  if (dataUrl.startsWith('data:') && dataUrl.length > 1024) {
    externalizeUrlIfElectron(dataUrl).then((stored) => {
      if (stored && stored !== dataUrl) {
        entry.dataUrl = stored
      }
    })
  }
}

function removePendingImage(id) {
  state.pendingImages = state.pendingImages.filter((item) => item.id !== id)
}

function clearPendingImages() {
  state.pendingImages = []
}

function addPendingFile({
  filePath = '',
  dataUrl = '',
  fileName = '',
  fileSize = 0,
  mimeType = '',
  relativePath = '',
  folderName = '',
  isFolder = false,
  fileCount = 0,
  folderFiles = []
} = {}) {
  if (!filePath && !dataUrl && !isFolder) return
  const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  state.pendingFiles.push({
    id,
    filePath: filePath || '',
    dataUrl: dataUrl || '',
    fileName: fileName || folderName || (filePath ? String(filePath).split(/[\\/]/).pop() : `file-${Date.now()}`),
    fileSize: Number(fileSize) || 0,
    mimeType: mimeType || '',
    relativePath: relativePath || '',
    folderName: folderName || '',
    isFolder: Boolean(isFolder),
    fileCount: Number(fileCount) || (Array.isArray(folderFiles) ? folderFiles.length : 0),
    folderFiles: Array.isArray(folderFiles) ? folderFiles : []
  })
}

function removePendingFile(id) {
  state.pendingFiles = state.pendingFiles.filter((item) => item.id !== id)
}

function clearPendingFiles() {
  state.pendingFiles = []
}

let persistInFlight = null
let persistQueued = false
let persistQueuedForceEmpty = false
let persistDebounceTimer = null
let persistDebounceResolvers = []

const RAM_SESSION_TRIM_THRESHOLD = 120
const RAM_SESSION_KEEP_TAIL = 80

const pendingDelta = {
  metaDirty: false,
  appends: [],
  patches: [],
  readAcks: [],
  deletes: [],
  clearSessions: new Set(),
  replaceSessions: new Set(),
  resetAll: false
}

function recordMsgAppend(sessionId, msg, metaDirty = true) {
  if (sessionId && msg) {
    pendingDelta.appends.push({ sessionId, msg: toPlainData(msg) })
    const meta = state.sessionHistoryMeta[sessionId]
    if (meta) {
      meta.totalCount = (meta.totalCount || 0) + 1
    } else {
      state.sessionHistoryMeta[sessionId] = {
        totalCount: (state.messagesBySession[sessionId] || []).length,
        hasMore: false
      }
    }
  }
  if (metaDirty) pendingDelta.metaDirty = true
}

function recordMsgPatch(sessionId, id, patch, metaDirty = false) {
  if (sessionId && id && patch) {
    pendingDelta.patches.push({ sessionId, id, patch: toPlainData(patch) })
  }
  if (metaDirty) pendingDelta.metaDirty = true
}

function recordMsgReadAck(sessionId, senderId, readerId, messageIds = []) {
  if (sessionId) {
    pendingDelta.readAcks.push({
      sessionId,
      senderId,
      readerId,
      messageIds: Array.isArray(messageIds) ? [...messageIds] : []
    })
  }
}

function recordMsgDelete(sessionId, id, metaDirty = true) {
  if (sessionId && id) {
    pendingDelta.deletes.push({ sessionId, id })
    const meta = state.sessionHistoryMeta[sessionId]
    if (meta && meta.totalCount > 0) meta.totalCount -= 1
  }
  if (metaDirty) pendingDelta.metaDirty = true
}

function recordSessionClear(sessionId) {
  if (sessionId) {
    pendingDelta.clearSessions.add(sessionId)
    pendingDelta.replaceSessions.delete(sessionId)
    state.sessionHistoryMeta[sessionId] = { totalCount: 0, hasMore: false }
  }
  pendingDelta.metaDirty = true
}

function recordSessionReplace(sessionId) {
  if (sessionId) {
    pendingDelta.replaceSessions.add(sessionId)
  }
  pendingDelta.metaDirty = true
}

function trimInactiveSessionsInRam(activeSid) {
  for (const [sid, list] of Object.entries(state.messagesBySession)) {
    if (sid === activeSid || !Array.isArray(list) || list.length <= RAM_SESSION_TRIM_THRESHOLD) continue
    const dropped = list.length - RAM_SESSION_KEEP_TAIL
    if (dropped > 0) {
      state.messagesBySession[sid] = list.slice(dropped)
      const prevMeta = state.sessionHistoryMeta[sid] || { totalCount: list.length, hasMore: false }
      state.sessionHistoryMeta[sid] = {
        totalCount: Math.max(prevMeta.totalCount || 0, list.length),
        hasMore: true
      }
    }
  }
}

async function loadMoreSessionMessages(sessionId, limit = 80) {
  if (!sessionId || typeof window === 'undefined' || !window.electronAPI?.loadSessionMessages) {
    return { loaded: 0, hasMore: false }
  }
  const current = state.messagesBySession[sessionId] || []
  const res = await window.electronAPI.loadSessionMessages({
    sessionId,
    loadedCount: current.length,
    limit
  })
  const older = Array.isArray(res?.messages) ? res.messages : []
  if (older.length > 0) {
    const existingIds = new Set(current.map((m) => m.id))
    const uniqueOlder = older.filter((m) => m?.id && !existingIds.has(m.id))
    if (uniqueOlder.length > 0) {
      state.messagesBySession[sessionId] = [...uniqueOlder, ...current]
    }
  }
  state.sessionHistoryMeta[sessionId] = {
    totalCount: Number(res?.totalCount) || (state.messagesBySession[sessionId]?.length || 0),
    hasMore: Boolean(res?.hasMore)
  }
  return { loaded: older.length, hasMore: Boolean(res?.hasMore) }
}

function withTimeout(promise, ms = 2500, fallbackValue = null) {
  let timer = null
  return Promise.race([
    Promise.resolve(promise).catch(() => fallbackValue),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(fallbackValue), ms)
    })
  ]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

async function runPersistOnce({ forceEmpty = false } = {}) {
  const isMock = state.mode === 'mock'
  const profileData = {
    currentUser: toPlainData(state.currentUser),
    mode: state.mode,
    serverUrl: state.serverUrl,
    onboarded: state.onboarded,
    contactRemarks: toPlainData(state.contactRemarks),
    deletedContactIds: toPlainData(state.deletedContactIds),
    autoDeleteInactiveFriends: Boolean(state.autoDeleteInactiveFriends),
    autoDeleteInactiveDays: Math.max(1, Number(state.autoDeleteInactiveDays) || 30)
  }

  // WeChat-style incremental disk persistence in Electron (avoids serializing/duplicating entire history in RAM & IDB)
  if (typeof window !== 'undefined' && window.electronAPI?.persistChatDelta && !isMock) {
    const appends = pendingDelta.appends.splice(0)
    const patches = pendingDelta.patches.splice(0)
    const readAcks = pendingDelta.readAcks.splice(0)
    const deletes = pendingDelta.deletes.splice(0)
    const clearSessions = Array.from(pendingDelta.clearSessions)
    pendingDelta.clearSessions.clear()
    const replaceIds = Array.from(pendingDelta.replaceSessions)
    pendingDelta.replaceSessions.clear()
    const resetAll = pendingDelta.resetAll
    pendingDelta.resetAll = false
    const shouldWriteMeta = pendingDelta.metaDirty || forceEmpty
    pendingDelta.metaDirty = false

    const replaceSessions = {}
    for (const sid of replaceIds) {
      replaceSessions[sid] = toPlainData(state.messagesBySession[sid] || [])
    }

    const delta = {
      forceEmpty,
      resetAll,
      appends,
      patches,
      readAcks,
      deletes,
      clearSessions,
      replaceSessions,
      ...(shouldWriteMeta
        ? {
            meta: {
              savedAt: Date.now(),
              profile: profileData,
              contacts: toPlainData(state.contacts),
              sessions: toPlainData(state.sessions),
              favoriteStickers: toPlainData(state.favoriteStickers)
            }
          }
        : {})
    }

    if (
      !delta.meta &&
      appends.length === 0 &&
      patches.length === 0 &&
      readAcks.length === 0 &&
      deletes.length === 0 &&
      clearSessions.length === 0 &&
      replaceIds.length === 0 &&
      !resetAll
    ) {
      return
    }

    try {
      const diag = await window.electronAPI.persistChatDelta(delta)
      if (diag && typeof diag === 'object') {
        state.persistenceDiag = diag
      } else {
        state.persistenceDiag = { ok: Boolean(diag), savedAt: Date.now() }
      }
    } catch (err) {
      state.persistenceDiag = { ok: false, primaryError: err?.message || 'IPC 增量保存异常' }
    }
    return
  }

  // Web / Mock IndexedDB fallback
  const snapshotObj = {
    savedAt: Date.now(),
    forceEmpty,
    profile: profileData,
    contacts: state.contacts,
    sessions: state.sessions,
    messagesBySession: state.messagesBySession,
    favoriteStickers: state.favoriteStickers
  }
  const plain = toPlainData(snapshotObj)
  await Promise.all([
    dbSet(STORAGE_KEYS.PROFILE, plain.profile, { alreadyPlain: true }).catch(() => {}),
    dbSet(STORAGE_KEYS.CONTACTS, plain.contacts, { alreadyPlain: true }).catch(() => {}),
    dbSet(isMock ? STORAGE_KEYS.MOCK_SESSIONS : STORAGE_KEYS.SESSIONS, plain.sessions, { alreadyPlain: true }).catch(() => {}),
    dbSet(isMock ? STORAGE_KEYS.MOCK_MESSAGES : STORAGE_KEYS.MESSAGES, plain.messagesBySession, { alreadyPlain: true }).catch(() => {}),
    dbSet(STORAGE_KEYS.STICKERS, plain.favoriteStickers, { alreadyPlain: true }).catch(() => {})
  ])
}

function flushPersistQueue(forceEmpty = false) {
  if (persistInFlight) {
    persistQueued = true
    if (forceEmpty) persistQueuedForceEmpty = true
    return persistInFlight
  }
  persistInFlight = (async () => {
    let nextForce = forceEmpty
    do {
      persistQueued = false
      persistQueuedForceEmpty = false
      await runPersistOnce({ forceEmpty: nextForce })
      nextForce = persistQueuedForceEmpty
    } while (persistQueued)
  })().finally(() => {
    persistInFlight = null
  })
  return persistInFlight
}

function persistAll({ forceEmpty = false, immediate = false, metaDirty = true } = {}) {
  if (!state.initialized && !forceEmpty) return Promise.resolve()
  if (metaDirty) pendingDelta.metaDirty = true
  if (immediate || forceEmpty) {
    if (persistDebounceTimer) {
      clearTimeout(persistDebounceTimer)
      persistDebounceTimer = null
    }
    const p = flushPersistQueue(forceEmpty)
    const waiting = persistDebounceResolvers.splice(0)
    p.finally(() => waiting.forEach((r) => r()))
    return p
  }
  return new Promise((resolve) => {
    persistDebounceResolvers.push(resolve)
    if (persistDebounceTimer) clearTimeout(persistDebounceTimer)
    persistDebounceTimer = setTimeout(() => {
      persistDebounceTimer = null
      const waiting = persistDebounceResolvers.splice(0)
      flushPersistQueue(false).finally(() => waiting.forEach((r) => r()))
    }, 350)
  })
}

function triggerDesktopNotification(title, body, sessionId) {
  if (window.electronAPI?.showNotification) {
    window.electronAPI.showNotification({ title, body, sessionId })
    return
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
    const n = new Notification(title, { body })
    n.onclick = () => {
      window.focus()
      if (sessionId) selectSession(sessionId)
    }
  }
}

function buildGroupSessionMeta(session) {
  if (!session) return null
  const memberIds = toPlainData(session.memberIds || [])
  const groupFiles = toPlainData(session.groupFiles || []).map((f) => ({ ...f, localPath: '' }))
  const deletedGroupFileIds = toPlainData(session.deletedGroupFileIds || []).slice(-200)
  const removedMembers = toPlainData(session.removedMembers || {})
  const addedMembers = toPlainData(session.addedMembers || {})
  return {
    id: session.id,
    type: 'group',
    name: session.name,
    ownerId: session.ownerId || memberIds[0] || '',
    announcement: session.announcement || '',
    pinnedMessage: session.pinnedMessage ? toPlainData(session.pinnedMessage) : null,
    groupFiles,
    deletedGroupFileIds,
    removedMembers,
    addedMembers,
    memberIds,
    updatedAt: session.updatedAt || Date.now()
  }
}

function isGroupMemberRemoved(sessionOrMeta, memberId) {
  if (!sessionOrMeta || !memberId) return false
  const removedAt = Number(sessionOrMeta.removedMembers?.[memberId]) || 0
  if (removedAt <= 0) return false
  const addedAt = Number(sessionOrMeta.addedMembers?.[memberId]) || 0
  return removedAt >= addedAt
}

function mergeGroupMembership(session, incomingMeta) {
  if (!session || session.type !== 'group' || !incomingMeta || typeof incomingMeta !== 'object') {
    return { selfRemoved: false, changed: false }
  }
  session.removedMembers = session.removedMembers && typeof session.removedMembers === 'object' ? session.removedMembers : {}
  session.addedMembers = session.addedMembers && typeof session.addedMembers === 'object' ? session.addedMembers : {}
  let changed = false

  if (incomingMeta.removedMembers && typeof incomingMeta.removedMembers === 'object') {
    for (const [id, rawTs] of Object.entries(incomingMeta.removedMembers)) {
      if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue
      const ts = Number(rawTs) || 0
      if (ts > (Number(session.removedMembers[id]) || 0)) {
        session.removedMembers[id] = ts
        changed = true
      }
    }
  }
  if (incomingMeta.addedMembers && typeof incomingMeta.addedMembers === 'object') {
    for (const [id, rawTs] of Object.entries(incomingMeta.addedMembers)) {
      if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue
      const ts = Number(rawTs) || 0
      if (ts > (Number(session.addedMembers[id]) || 0)) {
        session.addedMembers[id] = ts
        changed = true
      }
    }
  }

  const prevList = Array.isArray(session.memberIds) ? session.memberIds : []
  const unionSet = new Set(prevList)
  if (Array.isArray(incomingMeta.memberIds)) {
    for (const id of incomingMeta.memberIds) {
      if (id) unionSet.add(id)
    }
  }
  const filtered = Array.from(unionSet).filter((id) => !isGroupMemberRemoved(session, id))
  if (filtered.length !== prevList.length || filtered.some((id, idx) => id !== prevList[idx])) {
    session.memberIds = filtered
    changed = true
  }
  const selfRemoved = isGroupMemberRemoved(session, state.currentUser.id)
  return { selfRemoved, changed }
}

function recordDeletedGroupFileId(session, fileId) {
  if (!session || !fileId) return
  session.deletedGroupFileIds = Array.isArray(session.deletedGroupFileIds) ? session.deletedGroupFileIds : []
  if (!session.deletedGroupFileIds.includes(fileId)) {
    session.deletedGroupFileIds.push(fileId)
    if (session.deletedGroupFileIds.length > 200) {
      session.deletedGroupFileIds = session.deletedGroupFileIds.slice(-200)
    }
  }
}

function mergeGroupFiles(session, incomingFiles = [], deletedIds = []) {
  if (!session) return
  session.deletedGroupFileIds = Array.isArray(session.deletedGroupFileIds) ? session.deletedGroupFileIds : []
  let changed = false
  if (Array.isArray(deletedIds) && deletedIds.length > 0) {
    for (const did of deletedIds) {
      if (did && !session.deletedGroupFileIds.includes(did)) {
        session.deletedGroupFileIds.push(did)
        changed = true
      }
    }
    if (session.deletedGroupFileIds.length > 200) {
      session.deletedGroupFileIds = session.deletedGroupFileIds.slice(-200)
    }
  }
  const deletedSet = new Set(session.deletedGroupFileIds)
  session.groupFiles = Array.isArray(session.groupFiles) ? session.groupFiles : []
  const beforeLen = session.groupFiles.length
  if (deletedSet.size > 0) {
    session.groupFiles = session.groupFiles.filter((f) => f?.id && !deletedSet.has(f.id))
    if (session.groupFiles.length !== beforeLen) changed = true
  }
  if (!Array.isArray(incomingFiles) || incomingFiles.length === 0) return
  const existingIds = new Set(session.groupFiles.map((f) => f.id))
  let added = false
  for (const f of incomingFiles) {
    if (f?.id && !deletedSet.has(f.id) && !existingIds.has(f.id)) {
      existingIds.add(f.id)
      const sanitized =
        f.uploaderId && f.uploaderId !== state.currentUser.id ? { ...f, localPath: '' } : f
      session.groupFiles.unshift(sanitized)
      added = true
    }
  }
  if (added) {
    session.groupFiles.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0))
  }
}

const lastGroupSyncAt = new Map()

function requestGroupSync(sessionId, force = false) {
  if (state.mode !== 'lan' || !window.electronAPI?.sendLanEvent) return
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group') return
  const now = Date.now()
  if (!force && now - (lastGroupSyncAt.get(sessionId) || 0) < 3000) return
  lastGroupSyncAt.set(sessionId, now)

  const targets = toPlainData(
    (session.memberIds || []).filter((id) => id !== state.currentUser.id && !String(id).startsWith('ipmsg-'))
  )
  if (targets.length === 0) return
  window.electronAPI.sendLanEvent(targets, {
    type: 'session:sync_request',
    data: {
      sessionId: session.id,
      requesterId: state.currentUser.id
    }
  })
}

function handleIncomingMessage(msg) {
  if (!msg || !msg.sessionId) return

  if (msg.senderId && Array.isArray(state.deletedContactIds) && state.deletedContactIds.includes(msg.senderId)) {
    state.deletedContactIds = state.deletedContactIds.filter((id) => id !== msg.senderId)
  }

  let senderContact = getContactById(msg.senderId)
  const rawSenderIp =
    senderContact?.ip ||
    msg.senderIp ||
    (String(msg.senderId || '').startsWith('ipmsg-') ? String(msg.senderId).slice(6) : '')
  const senderIp = isSelfIp(rawSenderIp) ? '' : rawSenderIp

  // Auto-register unknown LAN sender into contacts so replying always has a valid peer & IP
  if (
    msg.senderId &&
    msg.senderId !== state.currentUser.id &&
    msg.senderId !== 'system' &&
    !senderContact &&
    senderIp
  ) {
    senderContact = {
      id: msg.senderId,
      name: msg.senderName || '内网同事',
      empId: '',
      dept: '',
      bio: '',
      ip: senderIp,
      port: Number(msg.senderPort) || 3001,
      online: true,
      lastSeenAt: Date.now(),
      status: 'online',
      avatarColor: '#2F7CF6'
    }
    state.contacts.push(senderContact)
  } else if (senderContact) {
    senderContact.lastSeenAt = Date.now()
    if (senderIp && !senderContact.ip) {
      senderContact.ip = senderIp
      senderContact.online = true
    }
  }

  // Clear typing status immediately when a message arrives from this sender
  if (msg.senderId && state.typingBySession[msg.sessionId]?.[msg.senderId]) {
    delete state.typingBySession[msg.sessionId][msg.senderId]
  }

  // Ensure session exists automatically for serverless P2P DM or group messages
  const isGroupMsg = msg.sessionMeta?.type === 'group' || String(msg.sessionId).startsWith('group-')
  let session = state.sessions.find((s) => s.id === msg.sessionId)
  if (!session && !isGroupMsg && (!msg.sessionMeta || msg.sessionMeta.type === 'dm') && (msg.senderId || senderIp)) {
    session = findExistingDmSession(msg.senderId, senderIp)
    if (session) {
      msg.sessionId = session.id
      if (msg.senderId && !(session.memberIds || []).includes(msg.senderId)) {
        session.memberIds = [state.currentUser.id, msg.senderId]
      }
      if (senderIp) session.peerIp = senderIp
    }
  }
  if (!session && msg.sessionMeta) {
    if (msg.sessionMeta.type === 'group' && isGroupMemberRemoved(msg.sessionMeta, state.currentUser.id)) {
      return
    }
    const isDmMeta = msg.sessionMeta.type === 'dm'
    session = {
      ...msg.sessionMeta,
      // Note: sender's sessionMeta.peerIp is our own IP for DM, so always use senderIp for DM!
      peerIp: isDmMeta ? senderIp : (isSelfIp(msg.sessionMeta.peerIp) ? '' : msg.sessionMeta.peerIp || ''),
      unreadCount: 0,
      hasMention: false
    }
    if (session.type === 'group') {
      mergeGroupMembership(session, msg.sessionMeta)
    }
    state.sessions.unshift(session)
  } else if (!session && isGroupMsg) {
    session = {
      id: msg.sessionId,
      type: 'group',
      name: '内网群聊',
      memberIds: msg.senderId && msg.senderId !== 'system' ? [state.currentUser.id, msg.senderId] : [state.currentUser.id],
      unreadCount: 0,
      hasMention: false,
      muted: false,
      updatedAt: msg.timestamp || Date.now()
    }
    state.sessions.unshift(session)
  } else if (!session && msg.senderId && msg.senderId !== 'system') {
    session = {
      id: msg.sessionId,
      type: 'dm',
      name: senderContact?.name || msg.senderName || '',
      peerIp: senderIp,
      memberIds: [state.currentUser.id, msg.senderId],
      unreadCount: 0,
      hasMention: false,
      muted: false,
      updatedAt: msg.timestamp
    }
    state.sessions.unshift(session)
  }

  if (session) {
    if (session.type === 'group') {
      if (msg.sessionMeta) {
        const memRes = mergeGroupMembership(session, msg.sessionMeta)
        if (memRes.selfRemoved) {
          state.sessions = state.sessions.filter((x) => x.id !== session.id)
          if (state.activeSessionId === session.id) {
            state.activeSessionId = state.sessions[0]?.id || ''
          }
          persistAll()
          return
        }
      }
      if (msg.senderId && msg.senderId !== 'system' && isGroupMemberRemoved(session, msg.senderId)) {
        if (state.mode === 'lan' && window.electronAPI?.sendLanEvent) {
          window.electronAPI.sendLanEvent([msg.senderId], {
            type: 'session:member_removed',
            data: {
              sessionId: session.id,
              memberId: msg.senderId,
              memberIds: toPlainData(session.memberIds || []),
              removedMembers: toPlainData(session.removedMembers || {}),
              addedMembers: toPlainData(session.addedMembers || {}),
              operatorName: getContactDisplayName(session.ownerId || state.currentUser.id)
            }
          })
        }
        return
      }
    }
    session.hidden = false
    if (session.type === 'group' && (Array.isArray(msg.sessionMeta?.groupFiles) || Array.isArray(msg.sessionMeta?.deletedGroupFileIds))) {
      mergeGroupFiles(session, msg.sessionMeta.groupFiles || [], msg.sessionMeta.deletedGroupFileIds || [])
    }
    if (session.type === 'dm') {
      if (senderIp && isSelfIp(session.peerIp)) {
        session.peerIp = senderIp
      } else if (senderIp && !session.peerIp) {
        session.peerIp = senderIp
      }
      if (senderContact || msg.senderName) {
        session.name = getContactDisplayName(senderContact || msg.senderId, msg.senderName || session.name)
      }
      if (senderIp) session.peerIp = senderIp
    }
  }

  if (!state.messagesBySession[msg.sessionId]) {
    state.messagesBySession[msg.sessionId] = []
  }
  const list = state.messagesBySession[msg.sessionId]
  const isNewMsg = !list.some((m) => m.id === msg.id)
  if (isNewMsg) {
    list.push(msg)
  }

  if (session) {
    session.updatedAt = msg.timestamp
    const isIncoming = msg.senderId !== state.currentUser.id && msg.msgType !== 'system'
    if (msg.msgType === 'shake' && msg.senderId !== state.currentUser.id) {
      if (activePopoutSessions.has(msg.sessionId)) {
        window.electronAPI?.syncChatPopoutState?.({
          sessionId: msg.sessionId,
          patch: { lastShakenAt: Date.now() }
        })
        if (typeof window !== 'undefined' && window.electronAPI?.shakeWindow) {
          window.electronAPI.shakeWindow(msg.sessionId)
        }
      } else {
        state.lastShakenAt = Date.now()
        if (typeof window !== 'undefined' && window.electronAPI?.shakeWindow) {
          window.electronAPI.shakeWindow()
        }
      }
    }
    const isPopoutOpen = activePopoutSessions.has(msg.sessionId)
    const isPopoutFocused = isPopoutOpen && focusedPopoutSessions.has(msg.sessionId)
    const windowFocused = typeof document !== 'undefined' ? document.hasFocus() : true
    const isViewedAndFocused = isPopoutOpen
      ? isPopoutFocused
      : state.activeSessionId === msg.sessionId && windowFocused
    if (msg.msgType === 'system' && typeof msg.content === 'string' && msg.content.includes('拍了拍')) {
      const m = msg.content.match(/“([^”]+)”/)
      const targetName = m ? m[1] : ''
      let targetId = msg.nudgeTargetId || ''
      if (!targetId && targetName) {
        if (targetName === state.currentUser.name) {
          targetId = state.currentUser.id
        } else {
          const matchedContact = state.contacts.find(
            (c) => c.name === targetName || getContactDisplayName(c) === targetName
          )
          if (matchedContact) targetId = matchedContact.id
        }
      }
      state.lastNudgeTargetName = targetName
      state.lastNudgeTargetId = targetId
      state.lastNudgeSessionId = msg.sessionId
      state.lastNudgeTs = Date.now()
      const isNudgingMe =
        msg.senderId !== state.currentUser.id &&
        (msg.nudgeTargetId === state.currentUser.id || (targetName && targetName === state.currentUser.name))
      if (isNudgingMe) {
        if (!isViewedAndFocused && state.enableNudgeAnimation) {
          state.pendingNudgeBySession[msg.sessionId] = state.currentUser.id
        }
        if (typeof window !== 'undefined' && window.electronAPI?.triggerScreenCrack) {
          window.electronAPI.triggerScreenCrack(msg.content)
        }
      }
    }
    if (isIncoming && !isViewedAndFocused) {
      if (!isPopoutOpen) {
        session.unreadCount = (session.unreadCount || 0) + 1
      }
      const mentionedAll =
        (Array.isArray(msg.mentions) && msg.mentions.includes('all')) ||
        (typeof msg.content === 'string' && (msg.content.includes('@所有人') || /(^|\s)@all(\s|$)/i.test(msg.content)))
      const mentionedMe =
        (Array.isArray(msg.mentions) && msg.mentions.includes(state.currentUser.id)) ||
        (typeof msg.content === 'string' && msg.content.includes(`@${state.currentUser.name}`))
      if (!isPopoutOpen && (mentionedAll || mentionedMe)) {
        session.hasMention = true
        session.mentionLabel = mentionedAll && !mentionedMe ? '[@所有人]' : '[有人@我]'
        session.mentionMessageId = msg.id
      }
      const preview = getMessagePreview(msg, session)
      triggerDesktopNotification(getSessionTitle(session), preview, session.id)
    } else if (isIncoming && isViewedAndFocused) {
      sendReadReceipt(session)
    }
    if (isIncoming && session.type === 'dm' && msg.msgType !== 'system') {
      // Peer replied in DM -> they have seen our earlier sent messages in this DM
      const peerId = msg.senderId || getPeerForDm(session)?.id
      handleReadAck({ sessionId: session.id, readerId: peerId, readerIp: msg.senderIp || '' })
    }
  }
  if (isNewMsg) {
    recordMsgAppend(msg.sessionId, msg, true)
  }
  persistAll()
}

function handleIncomingRecall({ sessionId, messageId, recalledBy }) {
  let list = state.messagesBySession[sessionId] || []
  let target = list.find((m) => m.id === messageId)
  if (!target) {
    for (const msgs of Object.values(state.messagesBySession)) {
      const found = (msgs || []).find((m) => m.id === messageId)
      if (found) {
        target = found
        break
      }
    }
  }
  if (target) {
    if (target.msgType === 'text' && !target.originalContent) {
      target.originalContent = target.content
    }
    target.recalled = true
    target.recalledBy = recalledBy
    recordMsgPatch(
      target.sessionId || sessionId,
      target.id,
      {
        recalled: true,
        recalledBy,
        ...(target.originalContent ? { originalContent: target.originalContent } : {})
      },
      false
    )
    persistAll({ metaDirty: false })
  }
}

function handleReadAck({ sessionId, readerId, readerIp, messageIds, readUpToTs }) {
  let list = state.messagesBySession[sessionId]
  let resolvedSid = sessionId
  if (!list && (readerId || readerIp)) {
    const dmSession = findExistingDmSession(readerId, readerIp)
    if (dmSession) {
      list = state.messagesBySession[dmSession.id]
      resolvedSid = dmSession.id
    }
  }
  if (!Array.isArray(list)) return
  const watermarkTs = Number(readUpToTs) || 0
  let changed = false
  for (const m of list) {
    if (
      m.senderId === state.currentUser.id &&
      !m.recalled &&
      m.msgType !== 'system' &&
      m.status !== 'failed' &&
      !m.pendingOffline
    ) {
      if (Array.isArray(messageIds) && messageIds.length > 0) {
        if (!messageIds.includes(m.id)) continue
      } else if (watermarkTs > 0 && Number(m.timestamp) > watermarkTs) {
        continue
      }
      if (!Array.isArray(m.readBy)) m.readBy = []
      if (readerId && !m.readBy.includes(readerId)) {
        m.readBy.push(readerId)
        changed = true
      }
      if (m.status !== 'read') {
        m.status = 'read'
        changed = true
      }
    }
  }
  if (changed) {
    recordMsgReadAck(resolvedSid, state.currentUser.id, readerId, messageIds)
    persistAll({ metaDirty: false })
  }
}

function mergeLanPeers(peers = []) {
  const now = Date.now()
  const deletedSet = new Set(Array.isArray(state.deletedContactIds) ? state.deletedContactIds : [])
  const selfEntry = { ...state.currentUser, online: true, lastSeenAt: now }
  const liveMap = new Map()
  for (const p of peers) {
    if (p.id !== state.currentUser.id && !deletedSet.has(p.id)) {
      liveMap.set(p.id, { ...p, online: true, lastSeenAt: p.lastSeen || now })
    }
  }

  // Keep previously seen contacts as offline when they disconnect, deduplicating ipmsg- if native LAN peer exists on same IP
  const liveIpsWithNative = new Set(
    Array.from(liveMap.values())
      .filter((p) => !String(p.id).startsWith('ipmsg-') && p.ip)
      .map((p) => p.ip)
  )
  const mergedContacts = [selfEntry]
  const seenIds = new Set([state.currentUser.id])
  const seenIps = new Set(selfEntry.ip ? [selfEntry.ip] : [])
  const isPlaceholderName = (n) => !n || ['admin', 'administrator', '内网link用户', '内网elink用户', '本机用户'].includes(String(n).trim().toLowerCase())

  for (const p of liveMap.values()) {
    seenIds.add(p.id)
    if (p.ip) seenIps.add(p.ip)
    mergedContacts.push(p)
  }
  for (const old of state.contacts) {
    if (seenIds.has(old.id) || deletedSet.has(old.id)) continue
    if (String(old.id).startsWith('ipmsg-') && old.ip && liveIpsWithNative.has(old.ip)) {
      continue
    }
    // Deduplicate offline contacts sharing the same IP (e.g. stale Admin entries)
    if (old.ip && seenIps.has(old.ip)) {
      continue
    }
    if (isPlaceholderName(old.name) && old.ip && state.contacts.some((c) => c.ip === old.ip && !isPlaceholderName(c.name))) {
      continue
    }
    seenIds.add(old.id)
    if (old.ip) seenIps.add(old.ip)
    mergedContacts.push({ ...old, online: false, lastSeenAt: old.lastSeenAt || old.lastSeen || now })
  }

  state.contacts = mergedContacts
  for (const s of state.sessions) {
    if (s.type !== 'dm') continue
    let peer = getPeerForDm(s)
    if (!peer && s.name && !['内网同事', 'Admin', 'Administrator'].includes(s.name)) {
      peer = state.contacts.find((c) => c.id !== state.currentUser.id && c.name === s.name) || null
    }
    if (peer) {
      const displayName = getContactDisplayName(peer)
      if (displayName && !['Admin', 'Administrator'].includes(peer.name)) {
        s.name = displayName
      } else if (!s.name && displayName) {
        s.name = displayName
      }
      if (peer.ip) s.peerIp = peer.ip
      if (!(s.memberIds || []).includes(state.currentUser.id) || !(s.memberIds || []).includes(peer.id)) {
        s.memberIds = [state.currentUser.id, peer.id]
      }
    }
  }
  deduplicateDmSessions()
  if (!(typeof window !== 'undefined' && window.electronAPI?.persistChatDelta && state.mode !== 'mock')) {
    dbSet(STORAGE_KEYS.CONTACTS, state.contacts)
  } else {
    pendingDelta.metaDirty = true
    persistAll()
  }

  // Sync group metadata/files for groups whose members are online (handles upgraded/reconnected clients)
  for (const s of state.sessions) {
    if (s.type !== 'group') continue
    const hasOnlineMember = (s.memberIds || []).some(
      (id) => id !== state.currentUser.id && getContactById(id)?.online
    )
    if (hasOnlineMember) {
      requestGroupSync(s.id, false)
    }
  }
}

async function resendMessage(sessionId, messageId) {
  const session = state.sessions.find((s) => s.id === sessionId)
  const list = state.messagesBySession[sessionId] || []
  const m = list.find((item) => item.id === messageId)
  if (!session || !m) return false
  if (state.mode !== 'lan' || !window.electronAPI?.sendLanEvent) return false

  const resolvedPeer = session.type === 'dm' ? getPeerForDm(session) : null
  const memberIds =
    session.type === 'dm' && resolvedPeer
      ? [state.currentUser.id, resolvedPeer.id]
      : toPlainData(session.memberIds || [])
  const lanTargets =
    session.type === 'group'
      ? memberIds.filter((id) => !String(id).startsWith('ipmsg-'))
      : memberIds
  const dmTargetIp = resolvedPeer?.ip || (!isSelfIp(session.peerIp) ? session.peerIp : '')
  if (session.type === 'dm' && !dmTargetIp && (!resolvedPeer || !resolvedPeer.online)) {
    showToast('对方当前不在线，请待对方上线后再点击重发')
    return false
  }
  const sessionMeta =
    session.type === 'group'
      ? buildGroupSessionMeta(session)
      : {
          id: session.id,
          type: 'dm',
          name: state.currentUser.name,
          peerIp: dmTargetIp,
          peerPort: resolvedPeer?.port || 3001,
          memberIds,
          updatedAt: m.timestamp
        }
  try {
    const res = await window.electronAPI.sendLanEvent(toPlainData(lanTargets), {
      type: 'message:new',
      data: toPlainData({ ...m, savedLocalPath: '', sessionMeta })
    })
    if (res?.ok) {
      m.pendingOffline = false
      m.status = 'sent'
      recordMsgPatch(sessionId, m.id, { pendingOffline: false, status: 'sent' }, false)
      persistAll({ metaDirty: false })
      showToast('消息重发成功')
      return true
    }
  } catch {
    // ignore
  }
  showToast('发送失败，对方可能仍不在线或网络未通')
  return false
}

function bindClientEvents() {
  if (listenersBound) return
  listenersBound = true

  imClient.on('connection:change', (status) => {
    if (state.mode !== 'lan') {
      state.connectionStatus = status
    }
  })

  imClient.on('auth:ok', async (payload) => {
    if (payload.user) {
      state.currentUser = { ...state.currentUser, ...payload.user }
    }
    if (Array.isArray(payload.contacts)) {
      state.contacts = payload.contacts
    }
    if (Array.isArray(payload.sessions)) {
      const unreadMap = new Map(
        state.sessions.map((s) => [s.id, { unreadCount: s.unreadCount || 0, hasMention: !!s.hasMention }])
      )
      state.sessions = payload.sessions.map((s) => ({
        ...s,
        unreadCount: unreadMap.get(s.id)?.unreadCount || 0,
        hasMention: unreadMap.get(s.id)?.hasMention || false
      }))
    }
    if (payload.messages) {
      for (const [sid, msgs] of Object.entries(payload.messages)) {
        state.messagesBySession[sid] = msgs
      }
    }
    await persistAll()
  })

  imClient.on('contacts:update', (contacts) => {
    state.contacts = contacts
    if (typeof window !== 'undefined' && window.electronAPI?.persistChatDelta && state.mode !== 'mock') {
      persistAll()
    } else {
      dbSet(STORAGE_KEYS.CONTACTS, state.contacts)
    }
  })

  imClient.on('session:created', (session) => {
    const idx = state.sessions.findIndex((s) => s.id === session.id)
    if (idx === -1) {
      state.sessions.unshift({ ...session, unreadCount: 0, hasMention: false })
      if (!state.messagesBySession[session.id]) {
        state.messagesBySession[session.id] = []
      }
    }
    persistAll()
  })

  imClient.on('session:updated', (session) => {
    const idx = state.sessions.findIndex((s) => s.id === session.id)
    if (idx !== -1) {
      state.sessions[idx] = { ...state.sessions[idx], ...session }
    }
    persistAll()
  })

  imClient.on('message:new', handleIncomingMessage)
  imClient.on('message:recalled', handleIncomingRecall)
  imClient.on('message:read_ack', handleReadAck)

  imClient.on('error', (err) => {
    if (err?.message) showToast(err.message)
  })

  if (window.electronAPI) {
    window.electronAPI.isMaximized().then((v) => {
      state.isMaximized = v
    })
    window.electronAPI.onMaximizedChange((v) => {
      state.isMaximized = v
    })
    window.electronAPI.onOpenSession((sid) => {
      if (activePopoutSessions.has(sid)) {
        popoutChatSession(sid)
        return
      }
      state.activeNav = 'messages'
      selectSession(sid)
      state.scrollToBottomRequest = { sessionId: sid, ts: Date.now() }
    })
    window.electronAPI.onTrayIgnoreAll?.(() => {
      for (const s of state.sessions) {
        if ((s.unreadCount || 0) > 0) {
          s.unreadCount = 0
          s.hasMention = false
          sendReadReceipt(s)
        }
      }
      persistAll()
    })
    window.electronAPI.onRemoteHostBarAction?.((action) => {
      if (action === 'toggle-control') {
        toggleHostRemoteControl()
      } else if (action === 'stop') {
        stopRemoteSession(true)
      }
    })

    // Serverless LAN P2P events
    window.electronAPI.onLanPeersUpdate((peers) => {
      if (state.mode === 'lan') {
        mergeLanPeers(peers)
      }
    })
    window.electronAPI.onLanIncomingEvent((payload) => {
      if (state.mode !== 'lan' || !payload) return
      if (payload.type === 'message:new') handleIncomingMessage(payload.data)
      else if (payload.type === 'message:recalled') handleIncomingRecall(payload.data)
      else if (payload.type === 'message:silent_delete') handleSilentDelete(payload.data)
      else if (payload.type === 'message:read_ack') handleReadAck(payload.data)
      else if (payload.type === 'session:created') {
        const s = payload.data
        if (s) {
          const existing = state.sessions.find((x) => x.id === s.id)
          if (!existing) {
            if (s.type === 'group' && isGroupMemberRemoved(s, state.currentUser.id)) {
              return
            }
            const nextSession = { ...s, unreadCount: 0, hasMention: false }
            if (nextSession.type === 'group') {
              mergeGroupMembership(nextSession, s)
            }
            state.sessions.unshift(nextSession)
            state.messagesBySession[s.id] = state.messagesBySession[s.id] || []
            persistAll()
          } else {
            if (existing.type === 'group') {
              const memRes = mergeGroupMembership(existing, s)
              if (memRes.selfRemoved) {
                state.sessions = state.sessions.filter((x) => x.id !== existing.id)
                if (state.activeSessionId === existing.id) {
                  state.activeSessionId = state.sessions[0]?.id || ''
                }
                persistAll()
                return
              }
            } else if (Array.isArray(s.memberIds)) {
              existing.memberIds = s.memberIds
            }
            if (s.ownerId && !existing.ownerId) existing.ownerId = s.ownerId
            if (s.announcement !== undefined && existing.announcement === undefined) {
              existing.announcement = s.announcement
            }
            if (Array.isArray(s.groupFiles) || Array.isArray(s.deletedGroupFileIds)) {
              mergeGroupFiles(existing, s.groupFiles || [], s.deletedGroupFileIds || [])
            }
            persistAll()
          }
        }
      } else if (payload.type === 'session:sync_request') {
        const { sessionId, requesterId } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (
          session &&
          session.type === 'group' &&
          requesterId &&
          requesterId !== state.currentUser.id &&
          window.electronAPI?.sendLanEvent
        ) {
          if (isGroupMemberRemoved(session, requesterId)) {
            window.electronAPI.sendLanEvent([requesterId], {
              type: 'session:member_removed',
              data: {
                sessionId: session.id,
                memberId: requesterId,
                memberIds: toPlainData(session.memberIds || []),
                removedMembers: toPlainData(session.removedMembers || {}),
                addedMembers: toPlainData(session.addedMembers || {}),
                operatorName: getContactDisplayName(session.ownerId || state.currentUser.id)
              }
            })
          } else if ((session.memberIds || []).includes(requesterId)) {
            window.electronAPI.sendLanEvent([requesterId], {
              type: 'session:sync_response',
              data: {
                sessionId: session.id,
                sessionMeta: buildGroupSessionMeta(session)
              }
            })
          }
        }
      } else if (payload.type === 'session:sync_response') {
        const { sessionId, sessionMeta } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session && session.type === 'group' && sessionMeta) {
          const memRes = mergeGroupMembership(session, sessionMeta)
          if (memRes.selfRemoved) {
            const removedName = session.name || '群聊'
            state.sessions = state.sessions.filter((x) => x.id !== sessionId)
            if (state.activeSessionId === sessionId) {
              state.activeSessionId = state.sessions[0]?.id || ''
            }
            persistAll()
            showToast(`你已被移出「${removedName}」`)
            return
          }
          if (Array.isArray(sessionMeta.groupFiles) || Array.isArray(sessionMeta.deletedGroupFileIds)) {
            mergeGroupFiles(session, sessionMeta.groupFiles || [], sessionMeta.deletedGroupFileIds || [])
          }
          if (sessionMeta.name && sessionMeta.updatedAt > (session.updatedAt || 0)) {
            session.name = sessionMeta.name
          }
          if (sessionMeta.announcement !== undefined && !session.announcement && sessionMeta.announcement) {
            session.announcement = sessionMeta.announcement
          }
          if (sessionMeta.pinnedMessage !== undefined) {
            session.pinnedMessage = sessionMeta.pinnedMessage
          }
          persistAll()
        }
      } else if (payload.type === 'session:pinned_message_updated') {
        const { sessionId, pinnedMessage } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session && session.type === 'group') {
          session.pinnedMessage = pinnedMessage || null
          persistAll()
        }
      } else if (payload.type === 'poll:create') {
        const poll = payload.data?.poll
        if (poll && poll.id && !state.lanPolls.some((p) => p.id === poll.id)) {
          state.lanPolls.unshift({ ...poll, votes: poll.votes || {} })
          if (state.lanPolls.length > 30) state.lanPolls.length = 30
          saveLanPolls()
          showToast(`收到局域网投票：${poll.title}`)
        }
      } else if (payload.type === 'poll:vote') {
        const { pollId, voterId, voterName, optionIds } = payload.data || {}
        const poll = state.lanPolls.find((p) => p.id === pollId)
        if (poll && voterId && Array.isArray(optionIds)) {
          if (!poll.votes || typeof poll.votes !== 'object') poll.votes = {}
          poll.votes[voterId] = {
            voterName: voterName || '内网同事',
            optionIds: [...optionIds],
            votedAt: Date.now()
          }
          saveLanPolls()
        }
      } else if (payload.type === 'poll:close') {
        const { pollId } = payload.data || {}
        const poll = state.lanPolls.find((p) => p.id === pollId)
        if (poll) {
          poll.closed = true
          saveLanPolls()
        }
      } else if (payload.type === 'remote:request') {
        const req = payload.data || {}
        if (!req.sessionId || !req.fromId) return
        if (!state.enableRemoteAssistReceive) {
          window.electronAPI?.sendLanEvent?.([req.fromId], {
            type: 'remote:reject',
            data: { sessionId: req.sessionId, reason: '对方已关闭接收远程协助邀请' }
          })
          return
        }
        if (state.remoteSession.status !== 'idle') {
          window.electronAPI?.sendLanEvent?.([req.fromId], {
            type: 'remote:reject',
            data: { sessionId: req.sessionId, reason: '对方正在忙或已处于远程协助中' }
          })
          return
        }
        state.remoteSession = {
          status: 'incoming',
          role: 'host',
          sessionId: req.sessionId,
          peerId: req.fromId,
          peerName: req.fromName || '内网同事',
          allowControl: Boolean(req.requestControl),
          incomingRequest: {
            sessionId: req.sessionId,
            fromId: req.fromId,
            fromName: req.fromName || '内网同事',
            mode: 'request',
            requestControl: Boolean(req.requestControl)
          }
        }
      } else if (payload.type === 'remote:invite') {
        const req = payload.data || {}
        if (!req.sessionId || !req.fromId) return
        if (!state.enableRemoteAssistReceive) {
          window.electronAPI?.sendLanEvent?.([req.fromId], {
            type: 'remote:reject',
            data: { sessionId: req.sessionId, reason: '对方已关闭接收远程协助邀请' }
          })
          return
        }
        if (state.remoteSession.status !== 'idle') {
          window.electronAPI?.sendLanEvent?.([req.fromId], {
            type: 'remote:reject',
            data: { sessionId: req.sessionId, reason: '对方正在忙或已处于远程协助中' }
          })
          return
        }
        state.remoteSession = {
          status: 'incoming',
          role: 'controller',
          sessionId: req.sessionId,
          peerId: req.fromId,
          peerName: req.fromName || '内网同事',
          allowControl: true,
          incomingRequest: {
            sessionId: req.sessionId,
            fromId: req.fromId,
            fromName: req.fromName || '内网同事',
            mode: 'invite',
            requestControl: true
          }
        }
      } else if (payload.type === 'remote:invite_accept') {
        const { sessionId, allowControl } = payload.data || {}
        if (state.remoteSession.sessionId === sessionId && state.remoteSession.role === 'host') {
          state.remoteSession.status = 'connecting'
          state.remoteSession.allowControl = Boolean(allowControl)
          if (allowControl) {
            window.electronAPI?.startRemoteControl?.()
          }
          window.electronAPI?.showRemoteHostBar?.({
            peerName: state.remoteSession.peerName || '同事',
            allowControl: Boolean(allowControl)
          })
        }
      } else if (payload.type === 'remote:accept') {
        const { sessionId, allowControl } = payload.data || {}
        if (state.remoteSession.sessionId === sessionId && state.remoteSession.role === 'controller') {
          state.remoteSession.status = 'connecting'
          state.remoteSession.allowControl = Boolean(allowControl)
        }
      } else if (payload.type === 'remote:reject') {
        const { sessionId, reason } = payload.data || {}
        if (state.remoteSession.sessionId === sessionId) {
          resetRemoteSessionState()
          showToast(reason || '对方已拒绝远程协助请求')
        }
      } else if (payload.type === 'remote:toggle_control') {
        const { sessionId, allowControl } = payload.data || {}
        if (state.remoteSession.sessionId === sessionId) {
          state.remoteSession.allowControl = Boolean(allowControl)
          showToast(allowControl ? '对方已开启远程控制权限' : '对方已切换为仅观看模式')
        }
      } else if (payload.type === 'remote:stop') {
        const { sessionId } = payload.data || {}
        if (state.remoteSession.sessionId === sessionId) {
          window.electronAPI?.stopRemoteControl?.()
          remoteSignalListener?.({ type: 'remote:stop', data: payload.data })
          resetRemoteSessionState()
          showToast('远程协助已结束')
        }
      } else if (payload.type === 'remote:offer' || payload.type === 'remote:answer' || payload.type === 'remote:ice') {
        const { sessionId } = payload.data || {}
        if (state.remoteSession.sessionId === sessionId) {
          remoteSignalListener?.(payload)
        }
      } else if (payload.type === 'session:typing') {
        if (!state.enableTypingIndicator) return
        const { sessionId, userId, userName } = payload.data || {}
        if (!sessionId || !userId || userId === state.currentUser.id) return
        let targetSession = state.sessions.find((s) => s.id === sessionId)
        if (!targetSession) {
          targetSession = findExistingDmSession(userId)
        }
        if (!targetSession || targetSession.type !== 'dm') return
        const sid = targetSession.id
        state.typingBySession[sid] = state.typingBySession[sid] || {}
        state.typingBySession[sid][userId] = {
          name: userName || getContactById(userId)?.name || '对方',
          expiresAt: Date.now() + 3500
        }
        setTimeout(() => {
          const entry = state.typingBySession[sid]?.[userId]
          if (entry && Date.now() >= entry.expiresAt) {
            delete state.typingBySession[sid][userId]
          }
        }, 3600)
      } else if (payload.type === 'session:group_file_added') {
        const { sessionId, file, sessionMeta } = payload.data || {}
        let session = state.sessions.find((s) => s.id === sessionId)
        if (!session && sessionMeta) {
          session = { ...sessionMeta, unreadCount: 0, hasMention: false }
          state.sessions.unshift(session)
          state.messagesBySession[session.id] = state.messagesBySession[session.id] || []
        }
        if (session && file) {
          mergeGroupFiles(session, [file])
          persistAll()
        }
      } else if (payload.type === 'session:group_file_removed') {
        const { sessionId, fileId, operatorId, deletedGroupFileIds } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session && fileId) {
          const list = Array.isArray(session.groupFiles) ? session.groupFiles : []
          const target = list.find((f) => f.id === fileId)
          const ownerId = session.ownerId || session.memberIds?.[0]
          if (!target || operatorId === ownerId || operatorId === target.uploaderId) {
            recordDeletedGroupFileId(session, fileId)
            mergeGroupFiles(session, [], deletedGroupFileIds || [fileId])
            persistAll()
          }
        }
      } else if (payload.type === 'session:dissolved') {
        const { sessionId, groupName, operatorName } = payload.data || {}
        const idx = state.sessions.findIndex((s) => s.id === sessionId)
        if (idx !== -1) {
          const removedName = groupName || state.sessions[idx].name || '群聊'
          state.sessions.splice(idx, 1)
          delete state.messagesBySession[sessionId]
          if (state.activeSessionId === sessionId) {
            state.activeSessionId = state.sessions[0]?.id || ''
          }
          persistAll()
          showToast(`群聊「${removedName}」已被 ${operatorName || '群主'} 解散`)
        }
      } else if (payload.type === 'session:announcement_updated') {
        const { sessionId, announcement, updatedAt, author } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session) {
          session.announcement = announcement || ''
          session.announcementUpdatedAt = updatedAt || Date.now()
          session.announcementAuthor = author || ''
          persistAll()
        }
      } else if (payload.type === 'session:name_updated') {
        const { sessionId, name, updatedAt } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session && name) {
          session.name = name
          session.updatedAt = updatedAt || Date.now()
          persistAll()
        }
      } else if (payload.type === 'session:member_removed') {
        const { sessionId, memberId, memberIds, removedMembers, addedMembers, operatorName } = payload.data || {}
        const idx = state.sessions.findIndex((s) => s.id === sessionId)
        if (idx !== -1) {
          const targetSession = state.sessions[idx]
          if (memberId === state.currentUser.id) {
            const removedName = targetSession.name || '群聊'
            state.sessions.splice(idx, 1)
            if (state.activeSessionId === sessionId) {
              state.activeSessionId = state.sessions[0]?.id || ''
            }
            showToast(`你已被 ${operatorName || '群主'} 移出「${removedName}」`)
          } else {
            const nowTs = Date.now()
            const syntheticRemoved = { ...(removedMembers || {}) }
            if (memberId) {
              syntheticRemoved[memberId] = Math.max(nowTs, Number(syntheticRemoved[memberId]) || 0)
            }
            mergeGroupMembership(targetSession, {
              memberIds: Array.isArray(memberIds) ? memberIds : targetSession.memberIds,
              removedMembers: syntheticRemoved,
              addedMembers: addedMembers || {}
            })
          }
          persistAll()
        }
      } else if (payload.type === 'session:member_left') {
        const { sessionId, memberId, memberIds, removedMembers, addedMembers } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session) {
          const nowTs = Date.now()
          const syntheticRemoved = { ...(removedMembers || {}) }
          if (memberId) {
            syntheticRemoved[memberId] = Math.max(nowTs, Number(syntheticRemoved[memberId]) || 0)
          }
          mergeGroupMembership(session, {
            memberIds: Array.isArray(memberIds) ? memberIds : session.memberIds,
            removedMembers: syntheticRemoved,
            addedMembers: addedMembers || {}
          })
          persistAll()
        }
      } else if (
        payload?.minAppVersion &&
        isVersionOlderThan(state.currentUser.appVersion, payload.minAppVersion)
      ) {
        showToast(`收到新版功能消息（需 v${payload.minAppVersion}+），当前版本过低，建议升级客户端`)
      }
    })

    // Global screenshot hotkey handler
    window.electronAPI.onScreenshotCaptured((dataUrl) => {
      if (!dataUrl) return
      addPendingImage({
        dataUrl,
        fileName: `screenshot-${Date.now()}.png`,
        mimeType: 'image/png'
      })
      if (!state.activeSessionId) {
        showToast('已捕获屏幕截图，请选择聊天会话后发送')
      }
    })

    if (window.electronAPI.onImagePreviewAction) {
      window.electronAPI.onImagePreviewAction((action) => {
        if (!action || !action.type || !action.item) return
        if (action.type === 'addSticker' && action.item.url) {
          addFavoriteSticker(action.item.url)
        } else if (action.type === 'forward' && action.item.url) {
          state.forwardMode = 'individual'
          state.forwardTargetMsgs = []
          state.forwardTargetMsg = {
            id: action.item.msgId || `img-${Date.now()}`,
            senderId: state.currentUser.id,
            senderName: state.currentUser.name,
            msgType: 'image',
            content: action.item.url,
            fileName: action.item.fileName || `image-${Date.now()}.png`,
            mimeType: action.item.mimeType || 'image/png',
            isSticker: Boolean(action.item.isSticker)
          }
        }
      })
    }

    if (window.electronAPI.onCompatPortConflict) {
      window.electronAPI.onCompatPortConflict((info) => {
        state.portConflictInfo = info
      })
    }
    if (window.electronAPI.onSettingsAction) {
      window.electronAPI.onSettingsAction(async (action) => {
        if (!action || !action.type) return
        if (action.type === 'saveSettings') {
          if (action.profile) updateProfile(action.profile)
          if (action.desktopFlags) {
            state.lockPassword = action.desktopFlags.lockPassword || ''
            state.enableTypingIndicator = action.desktopFlags.enableTypingIndicator !== false
            if (action.desktopFlags.enableRemoteAssistReceive !== undefined) {
              state.enableRemoteAssistReceive = action.desktopFlags.enableRemoteAssistReceive !== false
            }
            state.autoCheckUpdate = action.desktopFlags.autoCheckUpdate !== false
            if (action.desktopFlags.autoDeleteInactiveFriends !== undefined) {
              state.autoDeleteInactiveFriends = Boolean(action.desktopFlags.autoDeleteInactiveFriends)
            }
            if (action.desktopFlags.autoDeleteInactiveDays !== undefined) {
              state.autoDeleteInactiveDays = Math.max(1, Math.min(3650, Number(action.desktopFlags.autoDeleteInactiveDays) || 30))
            }
            if (Array.isArray(action.desktopFlags.navPanelItems)) {
              state.navPanelItems = action.desktopFlags.navPanelItems.slice(0, 3)
            }
            if (action.desktopFlags.themeMode !== undefined) {
              state.themeMode = normalizeThemeMode(action.desktopFlags.themeMode)
              applyThemeMode(state.themeMode)
            }
            if (action.desktopFlags.keepWindowOnScreenshot !== undefined) {
              state.keepWindowOnScreenshot = Boolean(action.desktopFlags.keepWindowOnScreenshot)
            }
            if (!state.enableTypingIndicator) {
              state.typingBySession = {}
            }
            if (state.autoDeleteInactiveFriends) {
              pruneInactiveContacts()
            }
          }
          if (action.server) {
            await applyServerSettings(action.server)
          }
          showToast('设置已保存并生效')
        } else if (action.type === 'updateNavPanel' && Array.isArray(action.items)) {
          state.navPanelItems = action.items.slice(0, 3)
          try {
            localStorage.setItem('nvv_nav_panel_items', JSON.stringify(state.navPanelItems))
          } catch {}
        } else if (action.type === 'openFilesTab') {
          openSettings('files')
        } else if (action.type === 'lockNow') {
          if (action.password) {
            state.lockPassword = action.password
            state.isLocked = true
          }
        } else if (action.type === 'openOnboarding') {
          state.showOnboarding = true
        } else if (action.type === 'ignoreUpdate') {
          state.ignoredUpdateVersion = action.version || ''
          state.showUpdateModal = false
        } else if (action.type === 'updateInfo') {
          state.updateInfo = action.updateInfo || null
        } else if (action.type === 'restoreFromDisk') {
          try {
            const res = await restoreFromDiskChatStore()
            if (res?.ok) {
              showToast(`已恢复 ${res.sessionCount} 个会话、${res.msgCount} 条聊天记录`)
            } else {
              showToast('当前目录未检测到有效记录，请手动导入 chat-store.json')
            }
          } catch (err) {
            showToast(`恢复失败：${err?.message || '文件格式无效'}`)
          }
        } else if (action.type === 'importBackup' && action.backup) {
          try {
            await importBackupData(action.backup)
          } catch (err) {
            showToast(`导入失败：${err?.message || '文件格式无效'}`)
          }
        } else if (action.type === 'exportBackup') {
          try {
            const backup = await exportBackupDataAsync()
            const json = JSON.stringify(backup, null, 2)
            const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
            const url = URL.createObjectURL(blob)
            const stamp = formatBackupStamp()
            const a = document.createElement('a')
            a.href = url
            a.download = `nvv-link-backup-${stamp}.json`
            a.click()
            URL.revokeObjectURL(url)
            showToast('已导出聊天记录与配置备份')
          } catch (err) {
            showToast(`导出失败：${err?.message || '未知错误'}`)
          }
        } else if (action.type === 'resetCache') {
          await resetLocalCache()
        }
      })
    }

    if (window.electronAPI.onChatPopoutClosed) {
      window.electronAPI.onChatPopoutClosed((sid) => {
        if (sid) {
          activePopoutSessions.delete(sid)
          focusedPopoutSessions.delete(sid)
          popoutStaticVersionBySession.delete(sid)
          state.popoutSessionIds = state.popoutSessionIds.filter((id) => id !== sid)
          if (activePopoutSessions.size === 0) {
            stopPopoutWatcher()
          }
        }
      })
    }

    if (window.electronAPI.onChatPopoutFocusChange) {
      window.electronAPI.onChatPopoutFocusChange(({ sessionId: sid, focused }) => {
        if (!sid) return
        if (focused) {
          focusedPopoutSessions.add(sid)
          const sess = state.sessions.find((s) => s.id === sid)
          if (sess) {
            const hadUnread = (sess.unreadCount || 0) > 0 || Boolean(sess.hasMention)
            sess.unreadCount = 0
            sess.hasMention = false
            sendReadReceipt(sess)
            if (hadUnread) persistAll()
          }
        } else {
          focusedPopoutSessions.delete(sid)
        }
      })
    }

    if (window.electronAPI.onChatPopoutAction) {
      const popoutHandlers = {
        sendMessage: (payload = {}, fallbackSessionId = '') =>
          sendMessage({
            ...payload,
            targetSessionId: payload?.targetSessionId || fallbackSessionId || state.activeSessionId
          }),
        resendMessage,
        sendTypingStatus,
        recallMessage,
        deleteMessage,
        togglePinGroupMessage,
        clearSessionMention,
        sendNudge,
        requestRemoteControl,
        inviteRemoteAssist,
        openSettings,
        removeMemberFromGroup,
        dissolveGroup,
        leaveGroup,
        updateGroupAnnouncement,
        updateGroupName,
        uploadGroupFile,
        downloadGroupFile,
        deleteGroupFile,
        requestGroupSync,
        loadMoreSessionMessages,
        addFavoriteSticker,
        removeFavoriteSticker,
        setContactRemark,
        forwardMessageToTargets,
        forwardMessagesToTargets,
        addMembersToActiveSession: (memberIds, targetSessionId) => {
          const prev = state.activeSessionId
          if (targetSessionId) state.activeSessionId = targetSessionId
          try {
            return addMembersToActiveSession(memberIds)
          } finally {
            if (targetSessionId && prev !== targetSessionId) state.activeSessionId = prev
          }
        }
      }
      window.electronAPI.onChatPopoutAction(async (action) => {
        if (!action?.type) return
        const handler = popoutHandlers[action.type]
        if (typeof handler === 'function') {
          const args = Array.isArray(action.args) ? action.args : []
          currentPopoutActionSessionId = action.sourceSessionId || ''
          try {
            await handler(...args)
          } finally {
            currentPopoutActionSessionId = ''
          }
          schedulePopoutSync()
        }
      })
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => {
      if (!state.activeSessionId) return
      const session = state.sessions.find((s) => s.id === state.activeSessionId)
      if (session && session.unreadCount > 0) {
        session.unreadCount = 0
        session.hasMention = false
        sendReadReceipt(session)
        persistAll()
      }
    })
    window.addEventListener('beforeunload', () => {
      persistAll({ immediate: true })
    })
  }
}

function skipInitAndEnter() {
  state.initTimedOut = false
  state.initError = ''
  state.initProgress = 100
  state.initStage = '已跳过恢复，进入会话'
  state.showOnboarding = false
  state.initialized = true
}

async function retryInitStore() {
  state.initialized = false
  state.initTimedOut = false
  state.initError = ''
  await initStore()
}

async function initStore() {
  state.initTimedOut = false
  state.initError = ''
  state.initProgress = 10
  state.initStage = '正在初始化应用事件...'
  bindClientEvents()

  const watchdog = setTimeout(() => {
    if (!state.initialized) {
      state.initTimedOut = true
      state.initError = '读取本地缓存或磁盘备份超时，可尝试重新恢复或跳过直接进入'
    }
  }, 10000)

  let savedProfile = null
  let diskStore = null
  let diskV2 = null
  try {
    state.initProgress = 20
    state.initStage = '正在读取本地缓存配置...'
    if (typeof window !== 'undefined' && window.electronAPI?.loadChatStoreV2) {
      diskV2 = await withTimeout(window.electronAPI.loadChatStoreV2(), 5000, null)
    } else if (typeof window !== 'undefined' && window.electronAPI?.loadChatStore) {
      diskStore = await withTimeout(window.electronAPI.loadChatStore(), 3000, null)
    }

    savedProfile = diskV2?.meta?.profile || (await withTimeout(dbGet(STORAGE_KEYS.PROFILE, null), 2200, null))
    if (!savedProfile?.currentUser && diskStore?.profile?.currentUser) {
      savedProfile = diskStore.profile
    }

    state.initProgress = 52
    state.initStage = '正在加载桌面配置与网络状态...'
    let runtimeVersion = ''
    if (window.electronAPI) {
      try {
        const [cfg, info, lanStatus] = await Promise.all([
          withTimeout(window.electronAPI.getDesktopConfig(), 2500, {}),
          withTimeout(window.electronAPI.getDesktopInfo(), 2500, {}),
          withTimeout(window.electronAPI.getLanStatus(), 2500, {})
        ])
        runtimeVersion = info?.version || ''
        state.enableTypingIndicator = cfg?.enableTypingIndicator !== false
        state.enableRemoteAssistReceive = cfg?.enableRemoteAssistReceive !== false
        state.lockPassword = cfg?.lockPassword || ''
        state.ignoredUpdateVersion = cfg?.ignoredUpdateVersion || ''
        state.autoCheckUpdate = cfg?.autoCheckUpdate !== false
        if (cfg?.autoDeleteInactiveFriends !== undefined) {
          state.autoDeleteInactiveFriends = Boolean(cfg.autoDeleteInactiveFriends)
        }
        if (cfg?.autoDeleteInactiveDays !== undefined) {
          state.autoDeleteInactiveDays = Math.max(1, Math.min(3650, Number(cfg.autoDeleteInactiveDays) || 30))
        }
        if (Array.isArray(cfg?.navPanelItems)) {
          state.navPanelItems = cfg.navPanelItems.slice(0, 3)
        }
        if (cfg?.themeMode !== undefined) {
          state.themeMode = normalizeThemeMode(cfg.themeMode)
          applyThemeMode(state.themeMode)
        }
        if (cfg?.keepWindowOnScreenshot !== undefined) {
          state.keepWindowOnScreenshot = Boolean(cfg.keepWindowOnScreenshot)
        }
        if (cfg?.lockEnabled && cfg?.lockPassword) {
          state.isLocked = true
        }
        if (lanStatus?.localIp) {
          state.currentUser.ip = lanStatus.localIp
        } else if (info?.localIps?.[0]) {
          state.currentUser.ip = info.localIps[0]
        }
      } catch {
        // ignore
      }
    }

    if (savedProfile?.currentUser) {
      state.currentUser = { ...state.currentUser, ...savedProfile.currentUser }
      if (!state.currentUser.id || state.currentUser.id === 'me') {
        state.currentUser.id = generateUniqueUserId()
      }
      state.mode = savedProfile.mode || (isElectronEnv ? 'lan' : 'mock')
      state.serverUrl = savedProfile.serverUrl || state.serverUrl
      if (savedProfile.contactRemarks && typeof savedProfile.contactRemarks === 'object') {
        state.contactRemarks = { ...savedProfile.contactRemarks }
      }
      if (Array.isArray(savedProfile.deletedContactIds)) {
        state.deletedContactIds = savedProfile.deletedContactIds.slice()
      }
      if (savedProfile.autoDeleteInactiveFriends !== undefined && !window.electronAPI) {
        state.autoDeleteInactiveFriends = Boolean(savedProfile.autoDeleteInactiveFriends)
      }
      if (savedProfile.autoDeleteInactiveDays !== undefined && !window.electronAPI) {
        state.autoDeleteInactiveDays = Math.max(1, Math.min(3650, Number(savedProfile.autoDeleteInactiveDays) || 30))
      }
    } else {
      state.mode = isElectronEnv ? 'lan' : 'mock'
    }
    if (runtimeVersion) {
      state.currentUser.appVersion = runtimeVersion
    }

    state.initProgress = 68
    state.initStage = '正在加载并合并历史消息...'
    let savedContacts = []
    let savedSessions = []
    let savedMessages = {}
    let savedStickers = []
    let usedDiskV2 = false
    let cleanupLegacyIdbAfterPersist = false

    if (state.mode !== 'mock' && diskV2 && diskV2.version === 2) {
      usedDiskV2 = true
      savedContacts = Array.isArray(diskV2.meta?.contacts) ? diskV2.meta.contacts : []
      savedSessions = Array.isArray(diskV2.meta?.sessions) ? diskV2.meta.sessions : []
      savedMessages = diskV2.recentMessagesBySession || {}
      savedStickers = Array.isArray(diskV2.meta?.favoriteStickers) ? diskV2.meta.favoriteStickers : []
      state.sessionHistoryMeta = diskV2.sessionHistoryMeta || {}

      // One-time safety check for legacy IndexedDB entries before purging bloated IDB message store
      const [idbContacts, idbSessions, idbMsgs, idbStickers] = await Promise.all([
        withTimeout(dbGet(STORAGE_KEYS.CONTACTS, null), 1500, null),
        withTimeout(dbGet(STORAGE_KEYS.SESSIONS, null), 1500, null),
        withTimeout(dbGet(STORAGE_KEYS.MESSAGES, null), 1800, null),
        withTimeout(dbGet(STORAGE_KEYS.STICKERS, null), 1500, null)
      ])
      if (Array.isArray(idbContacts) && idbContacts.length > 0) {
        const contactMap = new Map(savedContacts.filter((c) => c?.id).map((c) => [c.id, c]))
        for (const c of idbContacts) {
          if (c?.id && !contactMap.has(c.id)) {
            contactMap.set(c.id, c)
            pendingDelta.metaDirty = true
          }
        }
        savedContacts = Array.from(contactMap.values())
      }
      if (Array.isArray(idbSessions) && idbSessions.length > 0) {
        const sessionMap = new Map(savedSessions.filter((s) => s?.id).map((s) => [s.id, s]))
        for (const s of idbSessions) {
          if (s?.id && !sessionMap.has(s.id)) {
            sessionMap.set(s.id, s)
            pendingDelta.metaDirty = true
          }
        }
        savedSessions = Array.from(sessionMap.values())
      }
      if (idbMsgs && typeof idbMsgs === 'object') {
        for (const [sid, curList] of Object.entries(idbMsgs)) {
          if (!Array.isArray(curList) || curList.length === 0) continue
          const existing = Array.isArray(savedMessages[sid]) ? savedMessages[sid] : []
          const existingIds = new Set(existing.map((m) => m?.id).filter(Boolean))
          const missing = curList.filter((m) => m?.id && !existingIds.has(m.id))
          if (missing.length > 0 && !(state.sessionHistoryMeta[sid]?.totalCount >= curList.length)) {
            const combined = [...existing, ...missing].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
            savedMessages[sid] = combined.slice(-60)
            for (const m of missing) {
              recordMsgAppend(sid, m, false)
            }
            pendingDelta.metaDirty = true
          }
        }
      }
      if (Array.isArray(idbStickers) && idbStickers.length > 0 && savedStickers.length === 0) {
        savedStickers = idbStickers
        pendingDelta.metaDirty = true
      }
      if (idbMsgs || idbSessions || idbContacts || idbStickers) {
        cleanupLegacyIdbAfterPersist = true
      }
    } else {
      ;[savedContacts, savedSessions, savedMessages, savedStickers] = await Promise.all([
        withTimeout(dbGet(STORAGE_KEYS.CONTACTS, []), 2200, []),
        withTimeout(dbGet(state.mode === 'mock' ? STORAGE_KEYS.MOCK_SESSIONS : STORAGE_KEYS.SESSIONS, []), 2200, []),
        withTimeout(dbGet(state.mode === 'mock' ? STORAGE_KEYS.MOCK_MESSAGES : STORAGE_KEYS.MESSAGES, {}), 2200, {}),
        withTimeout(dbGet(STORAGE_KEYS.STICKERS, []), 2200, [])
      ])

      // Smart recovery & merge from disk chat-store.json if IndexedDB was lost/corrupted/partial on crash or reboot
      if (state.mode !== 'mock' && diskStore) {
        if (Array.isArray(diskStore.contacts) && diskStore.contacts.length > 0) {
          const contactMap = new Map()
          for (const c of Array.isArray(savedContacts) ? savedContacts : []) {
            if (c?.id) contactMap.set(c.id, c)
          }
          for (const c of diskStore.contacts) {
            if (c?.id && !contactMap.has(c.id)) contactMap.set(c.id, c)
          }
          savedContacts = Array.from(contactMap.values())
        }
        if (Array.isArray(diskStore.sessions) && diskStore.sessions.length > 0) {
          const sessionMap = new Map()
          for (const s of Array.isArray(savedSessions) ? savedSessions : []) {
            if (s?.id) sessionMap.set(s.id, s)
          }
          for (const s of diskStore.sessions) {
            if (!s?.id) continue
            const cur = sessionMap.get(s.id)
            if (!cur || (s.lastTime || 0) > (cur.lastTime || 0)) {
              sessionMap.set(s.id, s)
            }
          }
          savedSessions = Array.from(sessionMap.values())
        }
        if (diskStore.messagesBySession && typeof diskStore.messagesBySession === 'object') {
          const mergedMsgs = savedMessages && typeof savedMessages === 'object' ? { ...savedMessages } : {}
          for (const [sid, diskList] of Object.entries(diskStore.messagesBySession)) {
            if (!Array.isArray(diskList) || diskList.length === 0) continue
            const curList = Array.isArray(mergedMsgs[sid]) ? mergedMsgs[sid] : []
            const byId = new Map()
            for (const m of curList) {
              if (m?.id) byId.set(m.id, m)
            }
            for (const m of diskList) {
              if (m?.id && !byId.has(m.id)) byId.set(m.id, m)
            }
            mergedMsgs[sid] = Array.from(byId.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
          }
          savedMessages = mergedMsgs
        }
        if ((!Array.isArray(savedStickers) || savedStickers.length === 0) && Array.isArray(diskStore.favoriteStickers) && diskStore.favoriteStickers.length > 0) {
          savedStickers = diskStore.favoriteStickers
        }
      }
      if (state.mode !== 'mock' && window.electronAPI?.persistChatDelta) {
        for (const sid of Object.keys(savedMessages || {})) {
          if (Array.isArray(savedMessages[sid]) && savedMessages[sid].length > 0) {
            recordSessionReplace(sid)
          }
        }
        pendingDelta.metaDirty = true
        cleanupLegacyIdbAfterPersist = true
      }
    }
    state.favoriteStickers = Array.isArray(savedStickers) ? savedStickers : []

    state.initProgress = 86
    state.initStage = '正在连接局域网通讯服务...'
    if (window.electronAPI?.updateLanUser) {
      await withTimeout(window.electronAPI.updateLanUser(toPlainData(state.currentUser)), 2000, null)
    }

    if (state.mode === 'mock') {
      if (savedSessions.length > 0) {
        state.contacts = savedContacts
        state.sessions = savedSessions
        state.messagesBySession = savedMessages
      } else {
        const mock = createMockState(state.currentUser)
        state.contacts = mock.contacts
        state.sessions = mock.sessions
        state.messagesBySession = mock.messages
        state.activeSessionId = 'dm-linxiaofeng'
      }
      imClient.connectMock(state.currentUser)
      state.connectionStatus = 'mock'
    } else if (state.mode === 'lan' && window.electronAPI) {
      const initNow = Date.now()
      state.contacts = (Array.isArray(savedContacts) ? savedContacts : []).map((c) => ({
        ...c,
        online: c.id === state.currentUser.id,
        lastSeenAt: c.lastSeenAt || c.lastSeen || initNow
      }))
      state.sessions = Array.isArray(savedSessions) ? savedSessions : []
      state.messagesBySession = savedMessages && typeof savedMessages === 'object' ? savedMessages : {}
      deduplicateDmSessions()
      state.connectionStatus = 'lan'
      if (window.electronAPI.seedLanPeerIps) {
        const knownIps = state.contacts
          .filter((c) => c?.id !== state.currentUser.id && c?.ip)
          .map((c) => c.ip)
        if (knownIps.length > 0) {
          window.electronAPI.seedLanPeerIps(knownIps).catch(() => {})
        }
      }
      const peers = await withTimeout(window.electronAPI.getLanPeers(), 2000, [])
      mergeLanPeers(Array.isArray(peers) ? peers : [])
    } else {
      state.sessions = Array.isArray(savedSessions) ? savedSessions : []
      state.messagesBySession = savedMessages && typeof savedMessages === 'object' ? savedMessages : {}
      imClient.connectLive(state.serverUrl, state.currentUser)
    }

    if (state.mode !== 'mock' && state.sessions.length === 0 && diskStore && (diskStore.sessions?.length > 0 || Object.keys(diskStore.messagesBySession || {}).length > 0)) {
      try {
        await withTimeout(importBackupData(diskStore, { silent: true }), 2500, null)
      } catch {
        // ignore
      }
    }
    if (!state.activeSessionId && state.sessions.length > 0) {
      state.activeSessionId = sortedSessions.value[0]?.id || state.sessions[0].id
    }

    const hasRestoredHistory =
      (Array.isArray(state.sessions) && state.sessions.length > 0) ||
      (state.messagesBySession && Object.keys(state.messagesBySession).length > 0)
    const needsOnboarding = !savedProfile?.currentUser || (savedProfile.onboarded !== true && !hasRestoredHistory)
    state.onboarded = !needsOnboarding
    state.showOnboarding = needsOnboarding
    state.initProgress = 100
    state.initStage = '初始化完成'
    state.initTimedOut = false
    state.initError = ''
  } catch (err) {
    state.initError = err?.message || '初始化异常，已进入安全模式'
  } finally {
    clearTimeout(watchdog)
    state.initialized = true
  }

  await withTimeout(persistAll({ immediate: true, metaDirty: Boolean(!diskV2 || pendingDelta.metaDirty) }), 3000, null)

  if (typeof window !== 'undefined' && window.electronAPI?.persistChatDelta && state.mode !== 'mock') {
    if (cleanupLegacyIdbAfterPersist) {
      Promise.all([
        dbDelete(STORAGE_KEYS.MESSAGES),
        dbDelete(STORAGE_KEYS.SESSIONS),
        dbDelete(STORAGE_KEYS.CONTACTS),
        dbDelete(STORAGE_KEYS.STICKERS)
      ]).catch(() => {})
    }
    // Keep only tail 60 messages in RAM for initial sessions once persisted
    trimInactiveSessionsInRam(state.activeSessionId)
  }

  pruneInactiveContacts()
  if (typeof window !== 'undefined' && !window.__nvvInactivePruneTimer) {
    window.__nvvInactivePruneTimer = setInterval(() => {
      pruneInactiveContacts()
    }, 30 * 60 * 1000)
  }

  if (typeof window !== 'undefined' && window.electronAPI?.checkAppUpdate) {
    setTimeout(() => {
      checkForUpdates({ force: false, silent: true }).catch(() => {})
    }, 8000)
  }
}

function completeOnboarding(profileData = {}) {
  updateProfile(profileData)
  state.onboarded = true
  state.showOnboarding = false
  persistAll()
}

const readReceiptTimers = new Map()

function getSessionIncomingWatermark(sessionId) {
  const list = state.messagesBySession[sessionId]
  if (!Array.isArray(list) || list.length === 0) return Date.now()
  let maxTs = 0
  for (const m of list) {
    if (m && m.senderId !== state.currentUser.id && Number(m.timestamp) > maxTs) {
      maxTs = Number(m.timestamp)
    }
  }
  return maxTs || Date.now()
}

function flushReadReceipt(session) {
  if (!session) return
  if (state.mode === 'live') {
    imClient.send('message:read', { sessionId: session.id })
    return
  }
  if (state.mode === 'lan' && window.electronAPI) {
    let targets = []
    if (session.type === 'dm') {
      const resolvedPeer = getPeerForDm(session)
      if (resolvedPeer?.id && !String(resolvedPeer.id).startsWith('ipmsg-')) {
        targets = [resolvedPeer.id]
      } else {
        targets = toPlainData(
          (session.memberIds || []).filter(
            (id) => id !== state.currentUser.id && !String(id).startsWith('ipmsg-')
          )
        )
      }
    } else {
      targets = toPlainData(
        (session.memberIds || []).filter(
          (id) => id !== state.currentUser.id && !String(id).startsWith('ipmsg-')
        )
      )
    }
    if (targets.length === 0) return
    const readUpToTs = getSessionIncomingWatermark(session.id)
    window.electronAPI.sendLanEvent(targets, {
      type: 'message:read_ack',
      data: {
        sessionId: session.id,
        readerId: state.currentUser.id,
        readerIp: state.currentUser.ip || '',
        readUpToTs
      }
    })
  }
}

function sendReadReceipt(session) {
  if (!session) return
  if (state.mode === 'live') {
    flushReadReceipt(session)
    return
  }
  if (state.mode !== 'lan' || typeof window === 'undefined' || !window.electronAPI) return
  const existing = readReceiptTimers.get(session.id)
  if (existing) clearTimeout(existing)
  const timer = setTimeout(() => {
    readReceiptTimers.delete(session.id)
    flushReadReceipt(session)
  }, 250)
  readReceiptTimers.set(session.id, timer)
}

const lastTypingSentAt = new Map()

function sendTypingStatus(sessionId) {
  if (!sessionId || state.mode !== 'lan' || typeof window === 'undefined' || !window.electronAPI?.sendLanEvent) return
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'dm') return
  const now = Date.now()
  if (now - (lastTypingSentAt.get(sessionId) || 0) < 2000) return
  lastTypingSentAt.set(sessionId, now)

  const targets = toPlainData(
    (session.memberIds || []).filter((id) => id !== state.currentUser.id && !String(id).startsWith('ipmsg-'))
  )
  if (targets.length === 0) return
  window.electronAPI.sendLanEvent(targets, {
    type: 'session:typing',
    data: {
      sessionId: session.id,
      userId: state.currentUser.id,
      userName: state.currentUser.name
    }
  })
}

function setSessionDraft(sessionId, text, quote = null) {
  if (!sessionId) return
  const hasText = Boolean(text && String(text).length > 0)
  const hasQuote = Boolean(quote)
  if (!hasText && !hasQuote) {
    delete state.draftsBySession[sessionId]
    return
  }
  state.draftsBySession[sessionId] = {
    text: String(text || ''),
    quote: quote ? toPlainData(quote) : null
  }
}

function getSessionDraft(sessionId) {
  if (!sessionId) return { text: '', quote: null }
  return state.draftsBySession[sessionId] || { text: '', quote: null }
}

function selectSession(sessionId) {
  state.activeNav = 'messages'
  state.activeSessionId = sessionId
  trimInactiveSessionsInRam(sessionId)
  const session = state.sessions.find((s) => s.id === sessionId)
  if (session) {
    const hadUnread = (session.unreadCount || 0) > 0 || Boolean(session.hasMention)
    session.unreadCount = 0
    session.hasMention = false
    sendReadReceipt(session)
    if (session.type === 'group') {
      requestGroupSync(session.id, false)
    }
    if (hadUnread) persistAll()
  }
}

function makeDmId(uidA, uidB) {
  return 'dm-' + [uidA, uidB].sort().join('__')
}

function openOrCreateDm(contact) {
  if (!contact || contact.id === state.currentUser.id) return ''
  const displayName = getContactDisplayName(contact)
  const existing = findExistingDmSession(contact.id, contact.ip)
  if (existing) {
    existing.hidden = false
    if (displayName) existing.name = displayName
    if (contact.ip) existing.peerIp = contact.ip
    if (!(existing.memberIds || []).includes(contact.id) || !(existing.memberIds || []).includes(state.currentUser.id)) {
      existing.memberIds = [state.currentUser.id, contact.id]
    }
    selectSession(existing.id)
    return existing.id
  }

  if (state.mode === 'live') {
    imClient.send('session:create', {
      type: 'dm',
      memberIds: [contact.id],
      targetPeer: contact
    })
    state.activeNav = 'messages'
    return ''
  }

  if (!state.contacts.some((c) => c.id === contact.id)) {
    state.contacts.push(contact)
  }
  const id = makeDmId(state.currentUser.id, contact.id)
  const newSession = {
    id,
    type: 'dm',
    name: displayName || '',
    peerIp: contact.ip || '',
    memberIds: [state.currentUser.id, contact.id],
    unreadCount: 0,
    hasMention: false,
    muted: false,
    pinned: false,
    hidden: false,
    updatedAt: Date.now()
  }
  state.sessions.unshift(newSession)
  state.messagesBySession[id] = state.messagesBySession[id] || []
  selectSession(id)
  return id
}

function isNativeElinkContact(id) {
  if (!id) return false
  if (String(id).startsWith('ipmsg-')) return false
  const c = getContactById(id)
  if (c && c.protocol === 'ipmsg') return false
  return true
}

function createGroupChat({ name, memberIds }) {
  const elinkMemberIds = (memberIds || []).filter((id) => isNativeElinkContact(id))
  if (elinkMemberIds.length === 0) {
    showToast('仅支持邀请使用内网Link的成员创建群聊')
    return
  }
  const uniqueIds = Array.from(new Set([state.currentUser.id, ...elinkMemberIds]))
  if (state.mode === 'live') {
    imClient.send('session:create', {
      type: 'group',
      name,
      memberIds: uniqueIds
    })
    state.activeNav = 'messages'
    return
  }

  const groupId = `group-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const names = uniqueIds
    .map((id) => getContactById(id)?.name || id)
    .slice(0, 3)
    .join('、')
  const session = {
    id: groupId,
    type: 'group',
    ownerId: state.currentUser.id,
    name: (name || '').trim() || `${names}等(${uniqueIds.length}人)`,
    memberIds: uniqueIds,
    unreadCount: 0,
    hasMention: false,
    muted: false,
    updatedAt: Date.now()
  }
  const sysMsg = {
    id: `sys-${Date.now()}`,
    sessionId: groupId,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 发起了群聊`,
    timestamp: Date.now()
  }
  state.sessions.unshift(session)
  state.messagesBySession[groupId] = [sysMsg]
  recordMsgAppend(groupId, sysMsg, true)

  if (state.mode === 'lan' && window.electronAPI) {
    window.electronAPI.sendLanEvent(toPlainData(uniqueIds), { type: 'session:created', data: toPlainData(session) })
    window.electronAPI.sendLanEvent(toPlainData(uniqueIds), { type: 'message:new', data: toPlainData(sysMsg) })
  }

  selectSession(groupId)
  persistAll()
}

function addMembersToActiveSession(memberIds) {
  const session = state.sessions.find((s) => s.id === state.activeSessionId)
  if (!session || !memberIds.length) return

  const existingIds = new Set(session.memberIds || [])
  const existingIps = new Set(
    (session.memberIds || [])
      .map((id) => getContactById(id)?.ip)
      .filter(Boolean)
  )
  const freshIds = memberIds.filter((id) => {
    if (!isNativeElinkContact(id)) return false
    if (existingIds.has(id)) return false
    const ip = getContactById(id)?.ip
    if (ip && existingIps.has(ip)) return false
    return true
  })
  if (!freshIds.length) {
    showToast('仅支持邀请未入群的内网Link成员')
    return
  }

  if (state.mode === 'live') {
    imClient.send('session:add_members', {
      sessionId: session.id,
      memberIds: freshIds
    })
    return
  }

  if (session.type === 'dm') {
    const merged = Array.from(new Set([...session.memberIds, ...freshIds]))
    createGroupChat({ name: '', memberIds: merged })
    return
  }

  const merged = Array.from(new Set([...session.memberIds, ...freshIds]))
  session.memberIds = merged
  const now = Date.now()
  session.addedMembers = session.addedMembers && typeof session.addedMembers === 'object' ? session.addedMembers : {}
  for (const id of freshIds) {
    const removedAt = Number(session.removedMembers?.[id]) || 0
    session.addedMembers[id] = Math.max(now, removedAt + 1)
  }
  session.updatedAt = now
  const names = freshIds.map((id) => getContactById(id)?.name || id).join('、')
  const sysMsg = {
    id: `sys-${now}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 邀请 ${names} 加入了群聊`,
    timestamp: now
  }
  state.messagesBySession[session.id].push(sysMsg)
  recordMsgAppend(session.id, sysMsg, true)
  if (state.mode === 'lan' && window.electronAPI) {
    const syncSession = {
      ...toPlainData(session),
      groupFiles: toPlainData(session.groupFiles || []).map((f) => ({ ...f, localPath: '' }))
    }
    window.electronAPI.sendLanEvent(toPlainData(merged), { type: 'session:created', data: syncSession })
    window.electronAPI.sendLanEvent(toPlainData(merged), {
      type: 'message:new',
      data: toPlainData({ ...sysMsg, sessionMeta: buildGroupSessionMeta(session) })
    })
  }
  persistAll()
}

function removeMemberFromGroup(sessionId, memberId) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group') return
  const ownerId = session.ownerId || session.memberIds?.[0]
  if (ownerId !== state.currentUser.id) {
    showToast('只有群主可以移出群成员')
    return
  }
  if (!memberId || memberId === state.currentUser.id) return
  if (!session.memberIds?.includes(memberId)) return

  const prevMembers = [...session.memberIds]
  const nextMembers = prevMembers.filter((id) => id !== memberId)
  const now = Date.now()
  session.memberIds = nextMembers
  session.removedMembers = session.removedMembers && typeof session.removedMembers === 'object' ? session.removedMembers : {}
  const prevAdded = Number(session.addedMembers?.[memberId]) || 0
  session.removedMembers[memberId] = Math.max(now, prevAdded + 1)
  session.updatedAt = now

  const targetName = getContactById(memberId)?.name || memberId
  const sysMsg = {
    id: `sys-${now}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 将 ${targetName} 移出了群聊`,
    timestamp: now
  }
  state.messagesBySession[session.id] = state.messagesBySession[session.id] || []
  state.messagesBySession[session.id].push(sysMsg)
  recordMsgAppend(session.id, sysMsg, true)

  if (state.mode === 'lan' && window.electronAPI) {
    window.electronAPI.sendLanEvent(toPlainData(prevMembers), {
      type: 'session:member_removed',
      data: {
        sessionId: session.id,
        memberId,
        memberIds: toPlainData(nextMembers),
        removedMembers: toPlainData(session.removedMembers),
        addedMembers: toPlainData(session.addedMembers || {}),
        operatorName: state.currentUser.name
      }
    })
    window.electronAPI.sendLanEvent(toPlainData(nextMembers), {
      type: 'message:new',
      data: toPlainData({ ...sysMsg, sessionMeta: buildGroupSessionMeta(session) })
    })
  }
  persistAll()
}

function dissolveGroup(sessionId) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group') return
  const ownerId = session.ownerId || session.memberIds?.[0]
  if (ownerId !== state.currentUser.id) {
    showToast('只有群主可以解散群聊')
    return
  }
  const members = [...(session.memberIds || [])]
  const groupName = session.name || '群聊'
  const idx = state.sessions.findIndex((s) => s.id === sessionId)
  if (idx !== -1) state.sessions.splice(idx, 1)
  delete state.messagesBySession[sessionId]
  recordSessionClear(sessionId)
  if (state.activeSessionId === sessionId) {
    state.activeSessionId = state.sessions[0]?.id || ''
  }
  if (state.mode === 'lan' && window.electronAPI) {
    window.electronAPI.sendLanEvent(toPlainData(members), {
      type: 'session:dissolved',
      data: {
        sessionId,
        groupName,
        operatorName: state.currentUser.name
      }
    })
  }
  persistAll()
  showToast(`已解散群聊「${groupName}」`)
}

function leaveGroup(sessionId) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group') return
  const ownerId = session.ownerId || session.memberIds?.[0]
  if (ownerId === state.currentUser.id) {
    showToast('群主不能直接退出群聊，请使用解散群聊')
    return
  }
  const groupName = session.name || '群聊'
  const remainingMembers = (session.memberIds || []).filter((id) => id !== state.currentUser.id)
  session.memberIds = remainingMembers
  const now = Date.now()
  session.removedMembers = session.removedMembers && typeof session.removedMembers === 'object' ? session.removedMembers : {}
  const prevAdded = Number(session.addedMembers?.[state.currentUser.id]) || 0
  session.removedMembers[state.currentUser.id] = Math.max(now, prevAdded + 1)
  const sysMsg = {
    id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 退出了群聊`,
    timestamp: now
  }

  const idx = state.sessions.findIndex((s) => s.id === sessionId)
  if (idx !== -1) state.sessions.splice(idx, 1)
  delete state.messagesBySession[sessionId]
  recordSessionClear(sessionId)
  if (state.activeSessionId === sessionId) {
    state.activeSessionId = state.sessions[0]?.id || ''
  }

  const lanTargets = toPlainData(remainingMembers.filter((id) => !String(id).startsWith('ipmsg-')))
  if (state.mode === 'lan' && window.electronAPI && lanTargets.length > 0) {
    window.electronAPI.sendLanEvent(lanTargets, {
      type: 'session:member_left',
      data: {
        sessionId,
        memberId: state.currentUser.id,
        memberName: state.currentUser.name,
        memberIds: toPlainData(remainingMembers),
        removedMembers: toPlainData(session.removedMembers),
        addedMembers: toPlainData(session.addedMembers || {})
      }
    })
    window.electronAPI.sendLanEvent(lanTargets, {
      type: 'message:new',
      data: toPlainData({ ...sysMsg, sessionMeta: { ...buildGroupSessionMeta(session), memberIds: toPlainData(remainingMembers) } })
    })
  }
  persistAll()
  showToast(`已退出群聊「${groupName}」`)
}

function updateGroupAnnouncement(sessionId, announcement) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group') return
  const ownerId = session.ownerId || session.memberIds?.[0]
  if (ownerId !== state.currentUser.id) {
    showToast('只有群主可以设置群公告')
    return
  }
  const trimmed = String(announcement || '').trim()
  const now = Date.now()
  session.announcement = trimmed
  session.announcementUpdatedAt = now
  session.announcementAuthor = state.currentUser.name
  session.updatedAt = now

  const sysMsg = {
    id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: trimmed
      ? `${state.currentUser.name} 更新了群公告：${trimmed}`
      : `${state.currentUser.name} 清空了群公告`,
    timestamp: now
  }
  state.messagesBySession[session.id] = state.messagesBySession[session.id] || []
  state.messagesBySession[session.id].push(sysMsg)
  recordMsgAppend(session.id, sysMsg, true)

  const members = toPlainData((session.memberIds || []).filter((id) => !String(id).startsWith('ipmsg-')))
  if (state.mode === 'lan' && window.electronAPI && members.length > 0) {
    window.electronAPI.sendLanEvent(members, {
      type: 'session:announcement_updated',
      data: {
        sessionId: session.id,
        announcement: trimmed,
        updatedAt: now,
        author: state.currentUser.name
      }
    })
    window.electronAPI.sendLanEvent(members, {
      type: 'message:new',
      data: toPlainData({ ...sysMsg, sessionMeta: buildGroupSessionMeta(session) })
    })
  }
  persistAll()
  showToast(trimmed ? '群公告已更新' : '群公告已清空')
}

function updateGroupName(sessionId, newName) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group') return
  const trimmed = String(newName || '').trim()
  if (!trimmed) {
    showToast('群名称不能为空')
    return
  }
  if (trimmed === session.name) return
  const now = Date.now()
  session.name = trimmed
  session.updatedAt = now

  const sysMsg = {
    id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 将群名修改为“${trimmed}”`,
    timestamp: now
  }
  state.messagesBySession[session.id] = state.messagesBySession[session.id] || []
  state.messagesBySession[session.id].push(sysMsg)
  recordMsgAppend(session.id, sysMsg, true)

  const members = toPlainData((session.memberIds || []).filter((id) => !String(id).startsWith('ipmsg-')))
  if (state.mode === 'lan' && window.electronAPI && members.length > 0) {
    window.electronAPI.sendLanEvent(members, {
      type: 'session:name_updated',
      data: {
        sessionId: session.id,
        name: trimmed,
        updatedAt: now
      }
    })
    window.electronAPI.sendLanEvent(members, {
      type: 'message:new',
      data: toPlainData({ ...sysMsg, sessionMeta: buildGroupSessionMeta(session) })
    })
  }
  persistAll()
  showToast('群名称已更新')
}

async function sendMessage({
  targetSessionId = '',
  msgType = 'text',
  content = '',
  images = [],
  forwardTitle = '',
  forwardItems = [],
  filePath = '',
  fileName = '',
  fileSize = 0,
  mimeType = '',
  relativePath = '',
  folderName = '',
  isSticker = false,
  quote = null,
  mentions = [],
  nudgeTargetId = ''
}) {
  const session = state.sessions.find((s) => s.id === (targetSessionId || state.activeSessionId))
  if (!session) return

  let finalContent = content
  let fileUrl = ''
  let finalImages = Array.isArray(images) ? images.map((img) => ({ ...img })) : []
  const finalForwardItems = Array.isArray(forwardItems) ? toPlainData(forwardItems) : []

  if (state.mode === 'live' && (msgType === 'image' || msgType === 'file') && content.startsWith('data:')) {
    const uploaded = await imClient.uploadDataUrl(fileName, content)
    fileUrl = uploaded.url
    if (msgType === 'image') finalContent = uploaded.url
  } else if (state.mode === 'live' && msgType === 'mixed' && finalImages.length > 0) {
    for (const img of finalImages) {
      if (img?.content && img.content.startsWith('data:')) {
        const uploaded = await imClient.uploadDataUrl(img.fileName || `image-${Date.now()}.png`, img.content)
        img.content = uploaded.url
      }
    }
  } else if (state.mode !== 'mock') {
    if ((msgType === 'image' || msgType === 'file') && typeof finalContent === 'string' && finalContent.startsWith('data:')) {
      finalContent = await externalizeUrlIfElectron(finalContent)
    }
    if (finalImages.length > 0) {
      for (const img of finalImages) {
        if (img?.content && img.content.startsWith('data:')) {
          img.content = await externalizeUrlIfElectron(img.content)
        }
      }
    }
  }

  const msg = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sessionId: session.id,
    senderId: state.currentUser.id,
    senderName: state.currentUser.name,
    groupId: session.type === 'group' ? session.id : '',
    msgType,
    content: finalContent,
    ...(isSticker ? { isSticker: true } : {}),
    ...(finalImages.length > 0 ? { images: finalImages } : {}),
    ...(forwardTitle ? { forwardTitle } : {}),
    ...(finalForwardItems.length > 0 ? { forwardItems: finalForwardItems } : {}),
    filePath: filePath || '',
    savedLocalPath: filePath || '',
    fileName,
    fileSize,
    mimeType,
    ...(relativePath ? { relativePath } : {}),
    ...(folderName ? { folderName } : {}),
    fileUrl: fileUrl || finalContent,
    quote: quote || null,
    mentions: Array.isArray(mentions) ? mentions : [],
    nudgeTargetId: nudgeTargetId || '',
    readBy: [],
    timestamp: Date.now(),
    status: 'sent',
    recalled: false
  }

  if (state.mode === 'live') {
    imClient.send('message:send', msg)
    return
  }

  if (!state.messagesBySession[session.id]) state.messagesBySession[session.id] = []
  state.messagesBySession[session.id].push(msg)
  session.updatedAt = msg.timestamp
  recordMsgAppend(session.id, msg, true)
  persistAll()

  if (state.mode === 'lan' && window.electronAPI) {
    const resolvedPeer = session.type === 'dm' ? getPeerForDm(session) : null
    if (resolvedPeer && !(session.memberIds || []).includes(resolvedPeer.id)) {
      session.memberIds = [state.currentUser.id, resolvedPeer.id]
    }
    const memberIds = toPlainData(session.memberIds)
    const lanTargetIds =
      session.type === 'group'
        ? memberIds.filter((id) => !String(id).startsWith('ipmsg-'))
        : memberIds
    const dmTargetIp = resolvedPeer?.ip || (!isSelfIp(session.peerIp) ? session.peerIp : '')
    const sessionMeta =
      session.type === 'group'
        ? buildGroupSessionMeta(session)
        : {
            id: session.id,
            type: 'dm',
            name: state.currentUser.name,
            peerIp: dmTargetIp,
            peerPort: resolvedPeer?.port || 3001,
            memberIds,
            updatedAt: session.updatedAt
          }

    if (session.type === 'dm' && !dmTargetIp && (!resolvedPeer || !resolvedPeer.online)) {
      msg.status = 'failed'
      msg.pendingOffline = true
      recordMsgPatch(session.id, msg.id, { status: 'failed', pendingOffline: true }, false)
      persistAll({ metaDirty: false })
      showToast('对方当前不在线，消息未发出，对方上线后可点击重发')
      return
    }

    const res = await window.electronAPI.sendLanEvent(lanTargetIds, {
      type: 'message:new',
      data: toPlainData({ ...msg, savedLocalPath: '', sessionMeta })
    })
    if (session.type === 'dm' && !res?.ok) {
      msg.status = 'failed'
      msg.pendingOffline = true
      recordMsgPatch(session.id, msg.id, { status: 'failed', pendingOffline: true }, false)
      persistAll({ metaDirty: false })
      showToast(t('发送失败（对方可能离线），可点击消息旁红色图标手动重发'))
    }
  } else if (state.mode === 'mock') {
    const peer =
      session.type === 'dm'
        ? getPeerForDm(session)
        : getContactById(session.memberIds.find((id) => id !== state.currentUser.id))
    if (peer) {
      imClient.simulateMockReply(session, peer)
    }
  }
}

async function forwardSingleMessageToSession(sessionId, msg) {
  if (!sessionId || !msg) return
  if (msg.msgType === 'forward') {
    await sendMessage({
      targetSessionId: sessionId,
      msgType: 'forward',
      content: msg.forwardTitle || msg.content || '聊天记录',
      forwardTitle: msg.forwardTitle || msg.content || '聊天记录',
      forwardItems: Array.isArray(msg.forwardItems) ? msg.forwardItems : []
    })
  } else if (msg.msgType === 'mixed') {
    await sendMessage({
      targetSessionId: sessionId,
      msgType: 'mixed',
      content: msg.content || '',
      images: Array.isArray(msg.images) ? msg.images.map((img) => ({ ...img })) : []
    })
  } else if (msg.msgType === 'image') {
    await sendMessage({
      targetSessionId: sessionId,
      msgType: 'image',
      content: msg.content || msg.fileUrl || '',
      fileName: msg.fileName || `forward-${Date.now()}.png`,
      fileSize: msg.fileSize || 0,
      mimeType: msg.mimeType || 'image/png'
    })
  } else if (msg.msgType === 'file') {
    await sendMessage({
      targetSessionId: sessionId,
      msgType: 'file',
      content: msg.content || '',
      filePath: msg.savedLocalPath || msg.filePath || '',
      fileName: msg.fileName || '转发文件',
      fileSize: msg.fileSize || 0,
      mimeType: msg.mimeType || '',
      relativePath: msg.relativePath || '',
      folderName: msg.folderName || ''
    })
  } else {
    await sendMessage({
      targetSessionId: sessionId,
      msgType: 'text',
      content: msg.content || ''
    })
  }
}

async function forwardMessagesToTargets(msgs = [], targets = [], { mode = 'individual', title = '' } = {}) {
  const validMsgs = (Array.isArray(msgs) ? msgs : []).filter(
    (m) => m && !m.recalled && m.msgType !== 'system' && m.msgType !== 'shake'
  )
  if (validMsgs.length === 0 || !Array.isArray(targets) || targets.length === 0) return 0
  const sortedMsgs = [...validMsgs].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
  let sentCount = 0

  for (const target of targets) {
    let sessionId = ''
    if (target.kind === 'session') {
      sessionId = target.id
    } else if (target.kind === 'contact') {
      const contact = getContactById(target.id)
      if (!contact || contact.id === state.currentUser.id) continue
      const existing = findExistingDmSession(contact.id, contact.ip)
      if (existing) {
        existing.hidden = false
        sessionId = existing.id
      } else {
        const newSession = {
          id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'dm',
          name: contact.name,
          peerIp: contact.ip || '',
          memberIds: [state.currentUser.id, contact.id],
          unreadCount: 0,
          hasMention: false,
          muted: false,
          updatedAt: Date.now()
        }
        state.sessions.unshift(newSession)
        state.messagesBySession[newSession.id] = state.messagesBySession[newSession.id] || []
        sessionId = newSession.id
      }
    }

    if (!sessionId) continue

    if (mode === 'merged') {
      const forwardItems = sortedMsgs.map((m) => ({
        id: m.id,
        senderName: m.senderId === state.currentUser.id ? state.currentUser.name : getContactById(m.senderId)?.name || m.senderName || '内网同事',
        msgType: m.msgType,
        content: m.content || '',
        images: Array.isArray(m.images) ? m.images.map((img) => ({ ...img })) : undefined,
        forwardTitle: m.forwardTitle || undefined,
        forwardItems: Array.isArray(m.forwardItems) ? m.forwardItems : undefined,
        fileName: m.fileName || '',
        fileSize: m.fileSize || 0,
        timestamp: m.timestamp
      }))
      const finalTitle = title || '聊天记录'
      await sendMessage({
        targetSessionId: sessionId,
        msgType: 'forward',
        content: finalTitle,
        forwardTitle: finalTitle,
        forwardItems
      })
      sentCount += 1
    } else {
      for (const m of sortedMsgs) {
        await forwardSingleMessageToSession(sessionId, m)
      }
      sentCount += 1
    }
  }

  if (sentCount > 0) {
    showToast(
      mode === 'merged'
        ? `已合并转发 ${sortedMsgs.length} 条消息至 ${sentCount} 个会话`
        : `已逐条转发 ${sortedMsgs.length} 条消息至 ${sentCount} 个会话`
    )
  }
  return sentCount
}

async function forwardMessageToTargets(msg, targets = []) {
  return forwardMessagesToTargets(msg ? [msg] : [], targets, { mode: 'individual' })
}

function recallMessage(sessionId, messageId) {
  const list = state.messagesBySession[sessionId] || []
  const target = list.find((m) => m.id === messageId)
  if (!target || target.senderId !== state.currentUser.id) return
  if (Date.now() - target.timestamp > 2 * 60 * 1000) {
    showToast('发送超过 2 分钟的消息无法撤回')
    return
  }

  if (state.mode === 'live') {
    imClient.send('message:recall', { sessionId, messageId })
  } else {
    if (target.msgType === 'text' && !target.originalContent) {
      target.originalContent = target.content
    }
    target.recalled = true
    target.recalledBy = state.currentUser.name
    recordMsgPatch(
      sessionId,
      messageId,
      {
        recalled: true,
        recalledBy: state.currentUser.name,
        ...(target.originalContent ? { originalContent: target.originalContent } : {})
      },
      false
    )
    persistAll({ metaDirty: false })
    const session = state.sessions.find((s) => s.id === sessionId)
    if (state.mode === 'lan' && session && window.electronAPI) {
      window.electronAPI.sendLanEvent(toPlainData(session.memberIds), {
        type: 'message:recalled',
        data: { sessionId, messageId, recalledBy: state.currentUser.name }
      })
    }
  }
}

function handleSilentDelete({ sessionId, messageId }) {
  if (!sessionId || !messageId) return
  const list = state.messagesBySession[sessionId]
  const existed = Array.isArray(list) && list.some((m) => m.id === messageId)
  if (existed) {
    const session = state.sessions.find((s) => s.id === sessionId)
    if (session && (session.unreadCount || 0) > 0) {
      session.unreadCount = Math.max(0, session.unreadCount - 1)
    }
    deleteMessage(sessionId, messageId)
  }
}

function silentRecallNudge(sessionId, messageId) {
  const list = state.messagesBySession[sessionId] || []
  const target = list.find((m) => m.id === messageId)
  if (!target || target.senderId !== state.currentUser.id) return false
  if (Date.now() - target.timestamp > 5000) {
    showToast('拍一拍发送超过 5 秒无法撤回')
    return false
  }
  deleteMessage(sessionId, messageId)
  const session = state.sessions.find((s) => s.id === sessionId)
  if (state.mode === 'lan' && session && window.electronAPI) {
    window.electronAPI.sendLanEvent(toPlainData(session.memberIds), {
      type: 'message:silent_delete',
      data: { sessionId, messageId }
    })
  }
  return true
}

function deleteMessage(sessionId, messageId) {
  if (!sessionId || !messageId) return
  const list = state.messagesBySession[sessionId]
  if (!Array.isArray(list)) return
  const idx = list.findIndex((m) => m.id === messageId)
  if (idx === -1) return
  list.splice(idx, 1)
  const session = state.sessions.find((s) => s.id === sessionId)
  if (session?.pinnedMessage?.id === messageId) {
    session.pinnedMessage = null
  }
  recordMsgDelete(sessionId, messageId, true)
  persistAll()
  showToast('已删除该消息')
}

function togglePinGroupMessage(sessionId, msg) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group') return
  const isCurrentlyPinned = msg && session.pinnedMessage?.id === msg.id
  const nextPinned =
    !msg || isCurrentlyPinned
      ? null
      : {
          id: msg.id,
          senderName: getSenderDisplayName(msg),
          msgType: msg.msgType,
          content: msg.content || '',
          fileName: msg.fileName || '',
          pinnedBy: state.currentUser.name,
          pinnedAt: Date.now()
        }
  session.pinnedMessage = nextPinned
  session.updatedAt = Date.now()

  const members = toPlainData((session.memberIds || []).filter((id) => !String(id).startsWith('ipmsg-')))
  if (state.mode === 'lan' && typeof window !== 'undefined' && window.electronAPI && members.length > 0) {
    window.electronAPI.sendLanEvent(members, {
      type: 'session:pinned_message_updated',
      data: {
        sessionId: session.id,
        pinnedMessage: nextPinned
      }
    })
  }
  persistAll()
  showToast(nextPinned ? '已置顶该消息' : '已取消置顶')
}

function updateProfile({ name, empId, dept, bio, status, nudgeSuffix, avatar }) {
  state.currentUser = {
    ...state.currentUser,
    name: (name || state.currentUser.name).trim(),
    empId: empId !== undefined ? empId.trim() : state.currentUser.empId,
    dept: dept !== undefined ? dept.trim() : state.currentUser.dept,
    bio: bio !== undefined ? bio.trim() : state.currentUser.bio || '',
    nudgeSuffix: nudgeSuffix !== undefined ? nudgeSuffix.trim() : state.currentUser.nudgeSuffix || '',
    avatar: avatar !== undefined ? avatar : state.currentUser.avatar || '',
    status: status || state.currentUser.status
  }
  const idx = state.contacts.findIndex((c) => c.id === state.currentUser.id)
  if (idx !== -1) {
    state.contacts[idx] = { ...state.contacts[idx], ...state.currentUser }
  }
  if (state.mode === 'live') {
    imClient.send('user:update', state.currentUser)
  } else if (state.mode === 'lan' && window.electronAPI) {
    window.electronAPI.updateLanUser(toPlainData(state.currentUser))
  }
  persistAll()
  showToast('个人信息已更新')
}

async function applyServerSettings({ serverUrl, mode }) {
  const prevMode = state.mode
  if (serverUrl) state.serverUrl = serverUrl.trim()

  // Persist current mode's sessions/messages before switching
  if (prevMode !== mode) {
    await persistAll()
  }

  state.mode = mode
  if (mode === 'live') {
    if (prevMode === 'mock') {
      state.sessions = await dbGet(STORAGE_KEYS.SESSIONS, [])
      state.messagesBySession = await dbGet(STORAGE_KEYS.MESSAGES, {})
      state.activeSessionId = state.sessions[0]?.id || null
    }
    imClient.connectLive(state.serverUrl, state.currentUser)
    showToast(`正在连接内网服务端 ${state.serverUrl}`)
  } else if (mode === 'lan' && window.electronAPI) {
    imClient.disconnect()
    if (prevMode === 'mock') {
      state.sessions = await dbGet(STORAGE_KEYS.SESSIONS, [])
      state.messagesBySession = await dbGet(STORAGE_KEYS.MESSAGES, {})
      deduplicateDmSessions()
      state.activeSessionId = state.sessions[0]?.id || null
    }
    state.connectionStatus = 'lan'
    await window.electronAPI.updateLanUser(toPlainData(state.currentUser))
    if (window.electronAPI.seedLanPeerIps) {
      const knownIps = state.contacts
        .filter((c) => c?.id !== state.currentUser.id && c?.ip)
        .map((c) => c.ip)
      if (knownIps.length > 0) {
        window.electronAPI.seedLanPeerIps(knownIps).catch(() => {})
      }
    }
    const peers = await window.electronAPI.getLanPeers()
    mergeLanPeers(peers)
    showToast('已切换为免服务端局域网直连模式')
  } else {
    imClient.disconnect()
    const savedMockSessions = await dbGet(STORAGE_KEYS.MOCK_SESSIONS, [])
    const savedMockMessages = await dbGet(STORAGE_KEYS.MOCK_MESSAGES, {})
    if (savedMockSessions.length > 0) {
      const mock = createMockState(state.currentUser)
      state.contacts = mock.contacts
      state.sessions = savedMockSessions
      state.messagesBySession = savedMockMessages
      state.activeSessionId = savedMockSessions[0]?.id || 'dm-linxiaofeng'
    } else {
      const mock = createMockState(state.currentUser)
      state.contacts = mock.contacts
      state.sessions = mock.sessions
      state.messagesBySession = mock.messages
      state.activeSessionId = 'dm-linxiaofeng'
    }
    imClient.connectMock(state.currentUser)
    state.connectionStatus = 'mock'
    showToast('已切换为离线演示模式')
  }
  await persistAll()
}

function openSettings(tab = 'system') {
  if (typeof window !== 'undefined' && window.electronAPI?.openSettingsWindow) {
    window.electronAPI.openSettingsWindow({
      tab,
      initState: toPlainData({
        activeTab: tab,
        currentUser: state.currentUser,
        mode: state.mode,
        serverUrl: state.serverUrl,
        updateInfo: state.updateInfo,
        ignoredUpdateVersion: state.ignoredUpdateVersion
      })
    })
    return
  }
  state.settingsTab = tab
  state.showSettingsModal = true
}

async function initSettingsWindowState() {
  if (typeof window === 'undefined' || !window.electronAPI?.getSettingsInitState) return
  try {
    const init = await window.electronAPI.getSettingsInitState()
    if (init) {
      if (init.currentUser) state.currentUser = { ...state.currentUser, ...init.currentUser }
      if (init.mode) state.mode = init.mode
      if (init.serverUrl) state.serverUrl = init.serverUrl
      if (init.updateInfo !== undefined) state.updateInfo = init.updateInfo
      if (init.ignoredUpdateVersion !== undefined) state.ignoredUpdateVersion = init.ignoredUpdateVersion
      if (init.activeTab) state.settingsTab = init.activeTab
    }
    if (window.electronAPI.onSettingsTabSwitch) {
      window.electronAPI.onSettingsTabSwitch((payload) => {
        if (payload?.activeTab) state.settingsTab = payload.activeTab
        if (payload?.currentUser) state.currentUser = { ...state.currentUser, ...payload.currentUser }
        if (payload?.updateInfo !== undefined) state.updateInfo = payload.updateInfo
      })
    }
  } catch {
    // ignore
  }
}

function lockScreen() {
  if (!state.lockPassword) {
    showToast('请先在“系统设置”中设置锁屏密码')
    openSettings('system')
    return
  }
  state.isLocked = true
}

function unlockScreen(pwd) {
  if (pwd === state.lockPassword) {
    state.isLocked = false
    return true
  }
  return false
}

async function resetLocalCache() {
  await dbClearAll()
  if (state.mode === 'mock') {
    const mock = createMockState(state.currentUser)
    state.contacts = mock.contacts
    state.sessions = mock.sessions
    state.messagesBySession = mock.messages
  } else {
    state.sessions = []
    state.messagesBySession = {}
  }
  state.activeSessionId = null
  state.sessionHistoryMeta = {}
  state.onboarded = false
  pendingDelta.resetAll = true
  pendingDelta.appends.length = 0
  pendingDelta.patches.length = 0
  pendingDelta.readAcks.length = 0
  pendingDelta.deletes.length = 0
  pendingDelta.clearSessions.clear()
  pendingDelta.replaceSessions.clear()
  await persistAll({ forceEmpty: true, immediate: true })
  showToast('本地聊天缓存已重置（重启后将展示首次引导）')
}

const totalUnread = computed(() =>
  state.sessions.reduce((sum, s) => sum + (s.muted ? 0 : s.unreadCount || 0), 0)
)

const totalUnreadBadge = computed(() =>
  state.sessions.reduce((sum, s) => sum + (s.muted ? 0 : s.unreadCount || 0), 0)
)

const activeSession = computed(
  () => state.sessions.find((s) => s.id === state.activeSessionId) || null
)

const selectedContact = computed(
  () => state.contacts.find((c) => c.id === state.selectedContactId) || null
)

function selectContact(contactOrId) {
  state.selectedContactId = typeof contactOrId === 'string' ? contactOrId : (contactOrId?.id || null)
}

const sortedSessions = computed(() => {
  const q = state.searchQuery.trim().toLowerCase()
  return [...state.sessions]
    .filter((s) => (q ? true : !s.hidden && !state.popoutSessionIds.includes(s.id)))
    .sort((a, b) => {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
      if (pinDiff !== 0) return pinDiff
      return (b.updatedAt || 0) - (a.updatedAt || 0)
    })
    .filter((s) => {
      if (!q) return true
      const title = getSessionTitle(s).toLowerCase()
      if (title.includes(q)) return true
      const msgs = state.messagesBySession[s.id] || []
      return msgs.some((m) => !m.recalled && (m.content || '').toLowerCase().includes(q))
    })
})

const hasUnreadUpdate = computed(() =>
  Boolean(state.updateInfo?.hasUpdate && state.ignoredUpdateVersion !== state.updateInfo.latestVersion)
)

async function checkForUpdates({ force = false, silent = true } = {}) {
  if (typeof window === 'undefined' || !window.electronAPI?.checkAppUpdate) {
    if (!silent) showToast('仅桌面端支持自动检查更新')
    return null
  }
  try {
    const res = await window.electronAPI.checkAppUpdate(force)
    if (res?.ok) {
      state.updateInfo = res
      if (res.hasUpdate) {
        if (force || state.ignoredUpdateVersion !== res.latestVersion) {
          if (window.electronAPI?.openUpdateWindow) {
            window.electronAPI.openUpdateWindow(res)
          } else {
            state.showUpdateModal = true
          }
        }
      } else if (!silent) {
        showToast(`当前已是最新版本 v${res.currentVersion}`)
      }
    } else if (!silent) {
      showToast('当前处于离线或内网环境，无法连接 GitHub / Gitee')
    }
    return res
  } catch {
    if (!silent) showToast('检查更新失败，请稍后再试')
    return null
  }
}

async function ignoreUpdateVersion(version) {
  const ver = String(version || state.updateInfo?.latestVersion || '')
  state.ignoredUpdateVersion = ver
  state.showUpdateModal = false
  if (typeof window !== 'undefined' && window.electronAPI?.saveDesktopConfig) {
    await window.electronAPI.saveDesktopConfig({ ignoredUpdateVersion: ver }).catch(() => {})
  }
}

function dismissUpdateModal() {
  state.showUpdateModal = false
}

const filteredContacts = computed(() => {
  const q = state.searchQuery.trim().toLowerCase()
  const list = state.contacts
    .filter((c) => c.id !== state.currentUser.id)
    .filter((c) => {
      if (!q) return true
      const remark = (state.contactRemarks?.[c.id] || '').toLowerCase()
      return (
        remark.includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.empId || '').toLowerCase().includes(q) ||
        (c.dept || '').toLowerCase().includes(q) ||
        (c.ip || '').toLowerCase().includes(q)
      )
    })
  return sortContactsByElinkAndAlpha(list, getContactDisplayName)
})

const unreadTrayPayload = computed(() => {
  const items = state.sessions
    .filter((s) => !s.muted && (s.unreadCount || 0) > 0)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .map((s) => {
      const last = getLastMessage(s.id)
      const peer = s.type === 'dm' ? getPeerForDm(s) : null
      return {
        sessionId: s.id,
        title: getSessionTitle(s),
        count: s.unreadCount || 0,
        preview: last ? getMessagePreview(last, s) : '新消息',
        avatar: peer?.avatar || '',
        avatarColor: peer?.avatarColor || s.avatarColor || '#2F7CF6',
        isGroup: s.type === 'group'
      }
    })
  return {
    count: totalUnread.value,
    items
  }
})

function openSupportModal(tab = 'sponsor') {
  const targetTab = tab === 'opensource' ? 'opensource' : 'sponsor'
  state.sponsorModalTab = targetTab
  if (typeof window !== 'undefined' && window.electronAPI?.openSupportWindow) {
    window.electronAPI.openSupportWindow(targetTab)
    return
  }
  state.showSponsorModal = true
}

function openChatFilesModal() {
  if (typeof window !== 'undefined' && window.electronAPI?.openChatFilesWindow) {
    window.electronAPI.openChatFilesWindow()
    return
  }
  state.showChatFilesModal = true
}

function collectActiveSessionPreviewImages() {
  const list = state.activeSessionId ? state.messagesBySession[state.activeSessionId] || [] : []
  const items = []
  for (const m of list) {
    if (!m || m.recalled) continue
    if (m.msgType === 'image' && m.content && !m.isSticker) {
      items.push({
        url: m.content,
        fileName: m.fileName || '',
        localPath: m.savedLocalPath || m.filePath || '',
        mimeType: m.mimeType || 'image/png',
        isSticker: Boolean(m.isSticker),
        msgId: m.id
      })
    } else if (m.msgType === 'mixed' && Array.isArray(m.images)) {
      for (const img of m.images) {
        if (img?.content) {
          items.push({
            url: img.content,
            fileName: img.fileName || '',
            localPath: '',
            mimeType: img.mimeType || 'image/png',
            isSticker: false,
            msgId: m.id
          })
        }
      }
    }
  }
  return items
}

watch(
  () => state.previewImageUrl,
  (url) => {
    if (url && typeof window !== 'undefined' && window.electronAPI?.openImageWindow) {
      const items = collectActiveSessionPreviewImages()
      let index = items.findIndex((item) => item.url === url)
      if (index === -1) {
        items.push({ url })
        index = items.length - 1
      }
      window.electronAPI.openImageWindow({ url, items, index })
      state.previewImageUrl = ''
    }
  }
)

watch(
  () => state.showHistoryDrawer,
  (visible, prev) => {
    if (visible === prev) return
    if (typeof window !== 'undefined' && window.electronAPI?.expandWindow) {
      window.electronAPI.expandWindow(visible ? 320 : -320)
    }
  }
)

watch(
  unreadTrayPayload,
  (payload) => {
    if (typeof window !== 'undefined' && window.electronAPI?.setUnreadCount) {
      window.electronAPI.setUnreadCount(payload)
    }
  },
  { deep: true, immediate: true }
)

function addFavoriteSticker(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return
  if (state.favoriteStickers.includes(dataUrl)) {
    showToast('该表情已在收藏中')
    return
  }
  state.favoriteStickers.unshift(dataUrl)
  if (dataUrl.startsWith('data:') && dataUrl.length > 1024) {
    externalizeUrlIfElectron(dataUrl).then((stored) => {
      if (stored && stored !== dataUrl) {
        const idx = state.favoriteStickers.indexOf(dataUrl)
        if (idx !== -1) state.favoriteStickers[idx] = stored
      }
      persistAll()
    })
  } else {
    persistAll()
  }
  showToast('已添加到收藏表情')
}

function removeFavoriteSticker(index) {
  if (index >= 0 && index < state.favoriteStickers.length) {
    state.favoriteStickers.splice(index, 1)
    persistAll()
  }
}

function moveFavoriteStickerToTop(index) {
  if (index > 0 && index < state.favoriteStickers.length) {
    const [item] = state.favoriteStickers.splice(index, 1)
    state.favoriteStickers.unshift(item)
    persistAll()
    showToast('已移到最前')
  }
}

function clearSessionMention(sessionId) {
  const s = state.sessions.find((x) => x.id === sessionId)
  if (s) {
    s.hasMention = false
    s.mentionLabel = ''
    s.mentionMessageId = ''
    persistAll()
  }
}

function toggleMuteSession(sessionId) {
  const s = state.sessions.find((x) => x.id === sessionId)
  if (!s) return
  s.muted = !s.muted
  persistAll()
  showToast(s.muted ? '已开启消息免打扰' : '已开启新消息提醒')
}

function toggleSessionUnread(sessionId) {
  const s = state.sessions.find((x) => x.id === sessionId)
  if (!s) return
  if ((s.unreadCount || 0) > 0) {
    s.unreadCount = 0
    s.hasMention = false
    sendReadReceipt(s)
  } else {
    s.unreadCount = 1
  }
  persistAll()
}

function toggleSessionPin(sessionId) {
  const s = state.sessions.find((x) => x.id === sessionId)
  if (!s) return
  s.pinned = !s.pinned
  persistAll()
  showToast(s.pinned ? '已置顶会话' : '已取消置顶')
}

function hideSession(sessionId) {
  const s = state.sessions.find((x) => x.id === sessionId)
  if (!s) return
  s.hidden = true
  s.unreadCount = 0
  s.hasMention = false
  if (state.activeSessionId === sessionId) {
    state.activeSessionId = null
  }
  persistAll()
  showToast('已隐藏该会话（收到新消息时将自动恢复）')
}

function clearSessionMessages(sessionId) {
  if (!sessionId) return
  state.messagesBySession[sessionId] = []
  recordSessionClear(sessionId)
  persistAll()
  showToast('已清空聊天记录')
}

function deleteSession(sessionId) {
  state.sessions = state.sessions.filter((x) => x.id !== sessionId)
  delete state.messagesBySession[sessionId]
  recordSessionClear(sessionId)
  if (state.activeSessionId === sessionId) {
    state.activeSessionId = null
  }
  persistAll()
  showToast('已删除聊天会话')
}

async function refreshNetworkAndPeers() {
  if (state.mode === 'lan' && typeof window !== 'undefined' && window.electronAPI?.refreshLanPeers) {
    await window.electronAPI.updateLanUser(toPlainData(state.currentUser))
    const peers = await window.electronAPI.refreshLanPeers()
    mergeLanPeers(peers)
    showToast(`已刷新网络状态，发现 ${peers.length} 位在线成员`)
  } else if (state.mode === 'live') {
    imClient.connectLive(state.serverUrl, state.currentUser)
    showToast('已重新同步服务端状态与成员列表')
  } else {
    showToast('当前为离线演示模式')
  }
}

let lastNudgeSentAt = 0

async function sendNudge(targetUser, targetSessionId = '') {
  const sid = targetSessionId || state.activeSessionId
  if (!targetUser || !sid) return false
  const now = Date.now()
  const elapsed = now - lastNudgeSentAt
  if (elapsed < 30000) {
    const remainSec = Math.ceil((30000 - elapsed) / 1000)
    showToast(`拍一拍太频繁了，请 ${remainSec} 秒后再试`)
    return false
  }
  lastNudgeSentAt = now
  const suffix = targetUser.nudgeSuffix ? ` ${targetUser.nudgeSuffix}` : ''
  const targetDisplayName = getContactDisplayName(targetUser)
  const text = `${state.currentUser.name} 拍了拍 “${targetDisplayName}”${suffix}`
  await sendMessage({ targetSessionId: sid, msgType: 'system', content: text, nudgeTargetId: targetUser.id })
  return true
}

async function uploadGroupFile(sessionId, fileObj) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group' || !fileObj) return
  const now = Date.now()
  const fileId = `gf-${now}-${Math.random().toString(36).slice(2, 7)}`
  const fileName = fileObj.name || `group-file-${now}`
  const fileSize = Number(fileObj.size) || 0
  let localPath = ''
  let uploaderPort = 3001

  if (state.mode === 'lan' && window.electronAPI?.registerGroupFile) {
    const rawPath = window.electronAPI.getFilePath ? window.electronAPI.getFilePath(fileObj) : fileObj.path || ''
    if (!rawPath) {
      showToast('无法读取本地文件路径')
      return
    }
    const regRes = await window.electronAPI.registerGroupFile({
      fileId,
      filePath: rawPath,
      fileName,
      fileSize,
      sessionId
    })
    if (!regRes?.ok) {
      showToast(regRes?.error || '群文件注册失败')
      return
    }
    localPath = rawPath
    uploaderPort = regRes.port || 3001
  }

  const entry = {
    id: fileId,
    fileName,
    fileSize,
    uploaderId: state.currentUser.id,
    uploaderName: state.currentUser.name,
    uploaderIp: state.currentUser.ip || '',
    uploaderPort,
    uploadedAt: now,
    localPath
  }

  mergeGroupFiles(session, [entry])
  session.updatedAt = now

  const sysMsg = {
    id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 上传了群文件：${fileName}`,
    timestamp: now
  }
  state.messagesBySession[session.id] = state.messagesBySession[session.id] || []
  state.messagesBySession[session.id].push(sysMsg)
  recordMsgAppend(session.id, sysMsg, true)

  const members = toPlainData((session.memberIds || []).filter((id) => !String(id).startsWith('ipmsg-')))
  if (state.mode === 'lan' && window.electronAPI && members.length > 0) {
    const groupMeta = buildGroupSessionMeta(session)
    const syncEntry = { ...entry, localPath: '' }
    window.electronAPI.sendLanEvent(members, {
      type: 'session:group_file_added',
      data: { sessionId: session.id, file: syncEntry, sessionMeta: groupMeta }
    })
    window.electronAPI.sendLanEvent(members, {
      type: 'message:new',
      data: toPlainData({ ...sysMsg, sessionMeta: groupMeta })
    })
  }
  persistAll()
  showToast(`已上传群文件：${fileName}`)
}

async function downloadGroupFile(sessionId, groupFile) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || !groupFile) return
  if (groupFile.localPath && window.electronAPI?.openPathInFolder) {
    const openRes = await window.electronAPI.openPathInFolder(groupFile.localPath)
    if (openRes?.ok) return
    // Stale or deleted localPath: clear it and fall through to download from uploader
    groupFile.localPath = ''
    persistAll()
    if (groupFile.uploaderId === state.currentUser.id) {
      showToast('本地原文件已移动或删除，无法打开')
      return
    }
  }
  if (!window.electronAPI?.downloadGroupFile) {
    showToast('当前环境不支持直连下载群文件')
    return
  }
  const uploader = getContactById(groupFile.uploaderId)
  const host = uploader?.ip || groupFile.uploaderIp
  const port = uploader?.port || groupFile.uploaderPort || 3001
  showToast(`正在下载 ${groupFile.fileName}...`)
  const res = await window.electronAPI.downloadGroupFile({
    host,
    port,
    fileId: groupFile.id,
    fileName: groupFile.fileName,
    sessionName: session.name || '群聊'
  })
  if (res?.ok && res.localPath) {
    groupFile.localPath = res.localPath
    persistAll()
    showToast(`已保存至：${res.localPath}`)
  } else {
    showToast(res?.error || '下载群文件失败，请确认上传方在线')
  }
}

async function deleteGroupFile(sessionId, fileId) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session || session.type !== 'group' || !fileId) return
  const list = Array.isArray(session.groupFiles) ? session.groupFiles : []
  const target = list.find((f) => f.id === fileId)
  if (!target) return

  const ownerId = session.ownerId || session.memberIds?.[0]
  const canDelete = ownerId === state.currentUser.id || target.uploaderId === state.currentUser.id
  if (!canDelete) {
    showToast('仅群主或该文件上传者可删除群文件')
    return
  }

  session.groupFiles = list.filter((f) => f.id !== fileId)
  recordDeletedGroupFileId(session, fileId)
  session.updatedAt = Date.now()
  if (typeof window !== 'undefined' && window.electronAPI?.unregisterGroupFile) {
    await window.electronAPI.unregisterGroupFile(fileId)
  }

  const now = Date.now()
  const sysMsg = {
    id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 删除了群文件：${target.fileName}`,
    timestamp: now
  }
  state.messagesBySession[session.id] = state.messagesBySession[session.id] || []
  state.messagesBySession[session.id].push(sysMsg)
  recordMsgAppend(session.id, sysMsg, true)

  const members = toPlainData((session.memberIds || []).filter((id) => !String(id).startsWith('ipmsg-')))
  if (state.mode === 'lan' && window.electronAPI && members.length > 0) {
    const groupMeta = buildGroupSessionMeta(session)
    window.electronAPI.sendLanEvent(members, {
      type: 'session:group_file_removed',
      data: {
        sessionId: session.id,
        fileId,
        operatorId: state.currentUser.id,
        deletedGroupFileIds: groupMeta.deletedGroupFileIds
      }
    })
    window.electronAPI.sendLanEvent(members, {
      type: 'message:new',
      data: toPlainData({ ...sysMsg, sessionMeta: groupMeta })
    })
  }
  persistAll()
  showToast(`已删除群文件：${target.fileName}`)
}

function readLocalJsonArray(key) {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeLocalJsonArray(key, list) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(key, JSON.stringify(Array.isArray(list) ? list : []))
  } catch {
    // ignore
  }
}

function exportEfficiencyToolsSnapshot() {
  return {
    quickNotes: readLocalJsonArray('nvv_quick_notes_v1'),
    todoItems: readLocalJsonArray('nvv_todo_items_v1'),
    lanPolls: toPlainData(state.lanPolls),
    favoriteTools: readLocalJsonArray('nvv_favorite_tools_v1')
  }
}

function mergeEfficiencyToolsBackup(eff) {
  if (!eff || typeof eff !== 'object') return
  if (Array.isArray(eff.quickNotes) && eff.quickNotes.length > 0) {
    const existing = readLocalJsonArray('nvv_quick_notes_v1')
    const seen = new Set(existing.map((x) => x?.id).filter(Boolean))
    const merged = [...existing]
    for (const item of eff.quickNotes) {
      if (item && item.id && !seen.has(item.id)) {
        merged.push(item)
        seen.add(item.id)
      }
    }
    writeLocalJsonArray('nvv_quick_notes_v1', merged)
  }
  if (Array.isArray(eff.todoItems) && eff.todoItems.length > 0) {
    const existing = readLocalJsonArray('nvv_todo_items_v1')
    const seen = new Set(existing.map((x) => x?.id).filter(Boolean))
    const merged = [...existing]
    for (const item of eff.todoItems) {
      if (item && item.id && !seen.has(item.id)) {
        merged.push(item)
        seen.add(item.id)
      }
    }
    writeLocalJsonArray('nvv_todo_items_v1', merged)
  }
  if (Array.isArray(eff.lanPolls) && eff.lanPolls.length > 0) {
    const seen = new Set(state.lanPolls.map((p) => p?.id).filter(Boolean))
    for (const p of eff.lanPolls) {
      if (p && p.id && !seen.has(p.id)) {
        state.lanPolls.push(p)
        seen.add(p.id)
      }
    }
    if (state.lanPolls.length > 30) state.lanPolls.length = 30
    saveLanPolls()
  }
  if (Array.isArray(eff.favoriteTools) && eff.favoriteTools.length > 0) {
    const existing = readLocalJsonArray('nvv_favorite_tools_v1')
    const merged = Array.from(new Set([...existing, ...eff.favoriteTools].filter(Boolean)))
    writeLocalJsonArray('nvv_favorite_tools_v1', merged)
  }
}

async function exportBackupDataAsync() {
  if (typeof window !== 'undefined' && window.electronAPI?.exportChatStore && state.mode !== 'mock') {
    try {
      const full = await window.electronAPI.exportChatStore()
      if (full && (Array.isArray(full.sessions) || full.messagesBySession)) {
        return {
          backupVersion: 1,
          appVersion: state.currentUser.appVersion || '',
          exportedAt: Date.now(),
          data: {
            profile: full.profile?.currentUser || full.profile || exportBackupData().data.profile,
            contacts: Array.isArray(full.contacts) ? full.contacts : [],
            contactRemarks: full.profile?.contactRemarks || toPlainData(state.contactRemarks),
            sessions: Array.isArray(full.sessions) ? full.sessions : [],
            messagesBySession: full.messagesBySession || {},
            favoriteStickers: Array.isArray(full.favoriteStickers) ? full.favoriteStickers : [],
            efficiencyTools: exportEfficiencyToolsSnapshot()
          }
        }
      }
    } catch {
      // fall through to in-memory export
    }
  }
  return exportBackupData()
}

function exportBackupData() {
  return {
    backupVersion: 1,
    appVersion: state.currentUser.appVersion || '',
    exportedAt: Date.now(),
    data: {
      profile: {
        name: state.currentUser.name,
        empId: state.currentUser.empId,
        dept: state.currentUser.dept,
        bio: state.currentUser.bio,
        nudgeSuffix: state.currentUser.nudgeSuffix,
        avatar: state.currentUser.avatar || '',
        avatarColor: state.currentUser.avatarColor
      },
      contacts: toPlainData(state.contacts),
      contactRemarks: toPlainData(state.contactRemarks),
      sessions: toPlainData(state.sessions),
      messagesBySession: toPlainData(state.messagesBySession),
      favoriteStickers: toPlainData(state.favoriteStickers),
      efficiencyTools: exportEfficiencyToolsSnapshot()
    }
  }
}

async function importBackupData(backup, { silent = false } = {}) {
  const payload = backup?.data && typeof backup.data === 'object' ? backup.data : backup
  if (!payload || !Array.isArray(payload.sessions) || typeof payload.messagesBySession !== 'object') {
    throw new Error('备份文件格式无效')
  }
  const profileObj = payload.profile?.currentUser ? payload.profile.currentUser : payload.profile
  if (profileObj && typeof profileObj === 'object') {
    updateProfile(profileObj)
  }
  if (Array.isArray(payload.contacts)) {
    const existingIds = new Set(state.contacts.map((c) => c.id))
    for (const c of payload.contacts) {
      if (c?.id && c.id !== state.currentUser.id && !existingIds.has(c.id)) {
        state.contacts.push({ ...c, online: false })
        existingIds.add(c.id)
      }
    }
  }
  if (payload.contactRemarks && typeof payload.contactRemarks === 'object') {
    state.contactRemarks = { ...state.contactRemarks, ...payload.contactRemarks }
  }
  if (payload.efficiencyTools && typeof payload.efficiencyTools === 'object') {
    mergeEfficiencyToolsBackup(payload.efficiencyTools)
  }
  const existingSessionMap = new Map(state.sessions.map((s) => [s.id, s]))
  for (const s of payload.sessions) {
    if (!s?.id) continue
    if (!existingSessionMap.has(s.id)) {
      if (s.type === 'group' && isGroupMemberRemoved(s, state.currentUser.id)) continue
      state.sessions.push(s)
      existingSessionMap.set(s.id, s)
    } else if (s.type === 'group') {
      const targetGroup = existingSessionMap.get(s.id)
      mergeGroupMembership(targetGroup, s)
      if (Array.isArray(s.groupFiles) || Array.isArray(s.deletedGroupFileIds)) {
        mergeGroupFiles(targetGroup, s.groupFiles || [], s.deletedGroupFileIds || [])
      }
    }
  }
  for (const [sid, msgs] of Object.entries(payload.messagesBySession || {})) {
    if (sid === '__proto__' || sid === 'constructor' || sid === 'prototype') continue
    if (!Array.isArray(msgs)) continue
    const target = state.messagesBySession[sid] || []
    const existingMsgIds = new Set(target.map((m) => m.id))
    for (const m of msgs) {
      if (m?.id && !existingMsgIds.has(m.id)) {
        target.push(m)
        existingMsgIds.add(m.id)
      }
    }
    target.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
    state.messagesBySession[sid] = target
    recordSessionReplace(sid)
  }
  if (Array.isArray(payload.favoriteStickers)) {
    for (const st of payload.favoriteStickers) {
      if (st && !state.favoriteStickers.includes(st)) {
        state.favoriteStickers.push(st)
      }
    }
  }
  deduplicateDmSessions()
  if (!state.activeSessionId && state.sessions.length > 0) {
    state.activeSessionId = state.sessions[0].id
  }
  await persistAll({ immediate: true })
  if (!silent) {
    showToast('备份记录已成功导入并合并')
  }
}

async function restoreFromDiskChatStore() {
  if (typeof window === 'undefined' || !window.electronAPI?.loadChatStore) {
    return { ok: false, reason: 'not-electron' }
  }
  const diskStore = await window.electronAPI.loadChatStore()
  if (!diskStore || (!Array.isArray(diskStore.sessions) && !diskStore.messagesBySession)) {
    return { ok: false, reason: 'empty' }
  }
  const sessionCount = Array.isArray(diskStore.sessions) ? diskStore.sessions.length : 0
  let msgCount = 0
  for (const list of Object.values(diskStore.messagesBySession || {})) {
    if (Array.isArray(list)) msgCount += list.length
  }
  if (sessionCount === 0 && msgCount === 0) {
    return { ok: false, reason: 'empty' }
  }
  await importBackupData(diskStore)
  return { ok: true, sessionCount, msgCount }
}

function loadInitialLanPolls() {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem('nvv_lan_polls_v1')
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(0, 30) : []
  } catch {
    return []
  }
}

function saveLanPolls() {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem('nvv_lan_polls_v1', JSON.stringify(state.lanPolls.slice(0, 30)))
  } catch {
    // ignore
  }
}

function getOnlineNativePeerIds(filterIds = null) {
  const allowSet = Array.isArray(filterIds) && filterIds.length > 0 ? new Set(filterIds) : null
  return state.contacts
    .filter(
      (c) =>
        c.id !== state.currentUser.id &&
        c.online &&
        !String(c.id).startsWith('ipmsg-') &&
        (!allowSet || allowSet.has(c.id))
    )
    .map((c) => c.id)
}

function getPollBroadcastTargets(poll) {
  if (Array.isArray(poll?.targetIds) && poll.targetIds.length > 0) {
    const ids = new Set(poll.targetIds)
    if (poll.creatorId) ids.add(poll.creatorId)
    return getOnlineNativePeerIds(Array.from(ids))
  }
  return getOnlineNativePeerIds()
}

function createLanPoll({ title, options, multiple = false, anonymous = false, targetIds = [] }) {
  const cleanTitle = String(title || '').trim()
  const cleanOptions = (Array.isArray(options) ? options : [])
    .map((o) => String(o || '').trim())
    .filter(Boolean)
  if (!cleanTitle || cleanOptions.length < 2) return null

  const cleanTargets = Array.isArray(targetIds) ? targetIds.filter(Boolean) : []
  const poll = {
    id: `poll-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    options: cleanOptions.map((text, idx) => ({ id: `opt-${idx}`, text })),
    multiple: Boolean(multiple),
    anonymous: Boolean(anonymous),
    targetIds: cleanTargets,
    creatorId: state.currentUser.id,
    creatorName: state.currentUser.name || '本机用户',
    createdAt: Date.now(),
    closed: false,
    votes: {}
  }
  state.lanPolls.unshift(poll)
  if (state.lanPolls.length > 30) state.lanPolls.length = 30
  saveLanPolls()

  const targets = getPollBroadcastTargets(poll)
  if (targets.length > 0 && typeof window !== 'undefined' && window.electronAPI?.sendLanEvent) {
    window.electronAPI.sendLanEvent(targets, {
      type: 'poll:create',
      data: { poll: toPlainData(poll) }
    })
  }
  return poll
}

function submitLanPollVote(pollId, optionIds) {
  const poll = state.lanPolls.find((p) => p.id === pollId)
  if (!poll || poll.closed) return false
  const cleanIds = Array.isArray(optionIds) ? optionIds.filter(Boolean) : []
  if (cleanIds.length === 0) return false

  if (!poll.votes || typeof poll.votes !== 'object') poll.votes = {}
  poll.votes[state.currentUser.id] = {
    voterName: state.currentUser.name || '本机用户',
    optionIds: cleanIds,
    votedAt: Date.now()
  }
  saveLanPolls()

  const targets = getPollBroadcastTargets(poll)
  if (targets.length > 0 && typeof window !== 'undefined' && window.electronAPI?.sendLanEvent) {
    window.electronAPI.sendLanEvent(targets, {
      type: 'poll:vote',
      data: {
        pollId,
        voterId: state.currentUser.id,
        voterName: state.currentUser.name || '本机用户',
        optionIds: cleanIds
      }
    })
  }
  return true
}

function closeLanPoll(pollId) {
  const poll = state.lanPolls.find((p) => p.id === pollId)
  if (!poll) return false
  poll.closed = true
  saveLanPolls()

  const targets = getPollBroadcastTargets(poll)
  if (targets.length > 0 && typeof window !== 'undefined' && window.electronAPI?.sendLanEvent) {
    window.electronAPI.sendLanEvent(targets, {
      type: 'poll:close',
      data: { pollId, closedBy: state.currentUser.id }
    })
  }
  return true
}

function deleteLanPoll(pollId) {
  state.lanPolls = state.lanPolls.filter((p) => p.id !== pollId)
  saveLanPolls()
}

let remoteSignalListener = null

function setRemoteSignalListener(fn) {
  remoteSignalListener = typeof fn === 'function' ? fn : null
}

function resetRemoteSessionState() {
  window.electronAPI?.hideRemoteHostBar?.()
  state.remoteSession = {
    status: 'idle',
    role: null,
    sessionId: '',
    peerId: '',
    peerName: '',
    allowControl: false,
    incomingRequest: null
  }
}

function requestRemoteControl(peer) {
  if (!peer || !peer.id || String(peer.id).startsWith('ipmsg-')) {
    showToast('仅支持向在线的内网Link同事发起远程协助')
    return false
  }
  if (!peer.online) {
    showToast('对方当前不在线')
    return false
  }
  if (state.remoteSession.status !== 'idle') {
    showToast('当前已有进行中的远程协助会话')
    return false
  }
  const sessionId = `rc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  state.remoteSession = {
    status: 'requesting',
    role: 'controller',
    sessionId,
    peerId: peer.id,
    peerName: getContactDisplayName(peer),
    allowControl: false,
    incomingRequest: null
  }
  window.electronAPI?.sendLanEvent?.([peer.id], {
    type: 'remote:request',
    data: {
      sessionId,
      fromId: state.currentUser.id,
      fromName: state.currentUser.name || '内网同事',
      requestControl: true
    }
  })
  showToast(`已向「${getContactDisplayName(peer)}」发送远程协助请求，等待对方确认...`)
  return true
}

function inviteRemoteAssist(peer) {
  if (!peer || !peer.id || String(peer.id).startsWith('ipmsg-')) {
    showToast('仅支持邀请在线的内网Link同事协助本机')
    return false
  }
  if (!peer.online) {
    showToast('对方当前不在线')
    return false
  }
  if (state.remoteSession.status !== 'idle') {
    showToast('当前已有进行中的远程协助会话')
    return false
  }
  const sessionId = `rc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  state.remoteSession = {
    status: 'requesting',
    role: 'host',
    sessionId,
    peerId: peer.id,
    peerName: getContactDisplayName(peer),
    allowControl: true,
    incomingRequest: null
  }
  window.electronAPI?.sendLanEvent?.([peer.id], {
    type: 'remote:invite',
    data: {
      sessionId,
      fromId: state.currentUser.id,
      fromName: state.currentUser.name || '内网同事'
    }
  })
  showToast(`已邀请「${getContactDisplayName(peer)}」协助操作本机，等待对方接受...`)
  return true
}

async function acceptRemoteRequest({ allowControl = true } = {}) {
  const req = state.remoteSession.incomingRequest
  if (!req) return false
  state.remoteSession.status = 'connecting'
  state.remoteSession.allowControl = Boolean(allowControl)
  state.remoteSession.incomingRequest = null
  if (req.mode === 'invite') {
    window.electronAPI?.sendLanEvent?.([req.fromId], {
      type: 'remote:invite_accept',
      data: { sessionId: req.sessionId, allowControl: Boolean(allowControl) }
    })
    return true
  }
  if (allowControl && window.electronAPI?.startRemoteControl) {
    await window.electronAPI.startRemoteControl()
  }
  window.electronAPI?.showRemoteHostBar?.({
    peerName: req.fromName || state.remoteSession.peerName || '同事',
    allowControl: Boolean(allowControl)
  })
  window.electronAPI?.sendLanEvent?.([req.fromId], {
    type: 'remote:accept',
    data: { sessionId: req.sessionId, allowControl: Boolean(allowControl) }
  })
  return true
}

function rejectRemoteRequest() {
  const req = state.remoteSession.incomingRequest
  if (!req) return
  window.electronAPI?.sendLanEvent?.([req.fromId], {
    type: 'remote:reject',
    data: { sessionId: req.sessionId, reason: '对方拒绝了远程协助请求' }
  })
  resetRemoteSessionState()
}

function sendRemoteSignal(type, data = {}) {
  if (!state.remoteSession.peerId || !state.remoteSession.sessionId) return
  window.electronAPI?.sendLanEvent?.([state.remoteSession.peerId], {
    type,
    data: { sessionId: state.remoteSession.sessionId, ...data }
  })
}

async function toggleHostRemoteControl() {
  if (state.remoteSession.role !== 'host' || !state.remoteSession.sessionId) return
  const next = !state.remoteSession.allowControl
  state.remoteSession.allowControl = next
  if (next) {
    await window.electronAPI?.startRemoteControl?.()
  } else {
    await window.electronAPI?.stopRemoteControl?.()
  }
  window.electronAPI?.updateRemoteHostBar?.({
    peerName: state.remoteSession.peerName,
    allowControl: next
  })
  sendRemoteSignal('remote:toggle_control', { allowControl: next })
}

function stopRemoteSession(notifyPeer = true) {
  const sid = state.remoteSession.sessionId
  const peerId = state.remoteSession.peerId
  window.electronAPI?.stopRemoteControl?.()
  remoteSignalListener?.({ type: 'remote:stop', data: { sessionId: sid } })
  resetRemoteSessionState()
  if (notifyPeer && sid && peerId) {
    window.electronAPI?.sendLanEvent?.([peerId], {
      type: 'remote:stop',
      data: { sessionId: sid }
    })
  }
}

const activePopoutSessions = new Set()
const focusedPopoutSessions = new Set()
const popoutStaticVersionBySession = new Map()
let popoutSyncTimer = null
let popoutWatchStop = null
let lastPopoutToastTs = 0

function ensurePopoutWatcher() {
  if (popoutWatchStop || isChatPopoutWindow || !isElectronEnv) return
  popoutWatchStop = watch(
    () => {
      const sids = state.popoutSessionIds
      return [
        sids.length,
        state.themeMode,
        state.contacts.length,
        state.favoriteStickers.length,
        ...sids.map((sid) => {
          const s = state.sessions.find((x) => x.id === sid)
          const msgs = state.messagesBySession[sid]
          const lastMsg = msgs && msgs.length ? msgs[msgs.length - 1] : null
          return `${sid}:${msgs?.length || 0}:${lastMsg?.id || ''}:${lastMsg?.status || ''}:${lastMsg?.recalled ? 1 : 0}:${s?.updatedAt || 0}:${s?.announcement || ''}:${s?.name || ''}:${(s?.memberIds || []).length}:${(s?.groupFiles || []).length}:${Object.keys(state.typingBySession[sid] || {}).length}`
        })
      ]
    },
    () => {
      schedulePopoutSync()
    }
  )
}

function stopPopoutWatcher() {
  if (popoutWatchStop) {
    popoutWatchStop()
    popoutWatchStop = null
  }
}

function buildPopoutStatePayload(sessionId, { forceFull = false } = {}) {
  const session = state.sessions.find((s) => s.id === sessionId) || null
  const payload = {
    session: session ? toPlainData(session) : null,
    messages: toPlainData(state.messagesBySession?.[sessionId] || []),
    sessionHistoryMeta: toPlainData(state.sessionHistoryMeta?.[sessionId] || null),
    typingUsers: toPlainData(state.typingBySession?.[sessionId] || null),
    lastNudgeTs: state.lastNudgeTs,
    lastNudgeTargetName: state.lastNudgeTargetName,
    themeMode: state.themeMode
  }
  const staticKey = `${state.contacts.length}:${state.favoriteStickers.length}:${Object.keys(state.contactRemarks || {}).length}:${state.currentUser.name}:${state.currentUser.avatar}`
  if (forceFull || popoutStaticVersionBySession.get(sessionId) !== staticKey) {
    popoutStaticVersionBySession.set(sessionId, staticKey)
    payload.contacts = toPlainData(state.contacts || [])
    payload.currentUser = toPlainData(state.currentUser)
    payload.contactRemarks = toPlainData(state.contactRemarks || {})
    payload.favoriteStickers = toPlainData(state.favoriteStickers || [])
  }
  return payload
}

function schedulePopoutSync(targetSessionId = null) {
  if (isChatPopoutWindow || !isElectronEnv || activePopoutSessions.size === 0) return
  if (popoutSyncTimer) clearTimeout(popoutSyncTimer)
  popoutSyncTimer = setTimeout(() => {
    popoutSyncTimer = null
    const ids = targetSessionId ? [targetSessionId] : Array.from(activePopoutSessions)
    for (const sid of ids) {
      if (!activePopoutSessions.has(sid)) continue
      window.electronAPI?.syncChatPopoutState?.({
        sessionId: sid,
        patch: buildPopoutStatePayload(sid)
      })
    }
  }, 50)
}

function applyPopoutStatePatch(sessionId, patch) {
  if (!patch || !sessionId) return
  if (patch.session) {
    const idx = state.sessions.findIndex((s) => s.id === sessionId)
    if (idx !== -1) {
      state.sessions[idx] = patch.session
    } else {
      state.sessions = [patch.session]
    }
  }
  if (Array.isArray(patch.messages)) {
    state.messagesBySession[sessionId] = patch.messages
  }
  if (Array.isArray(patch.contacts)) {
    state.contacts = patch.contacts
  }
  if (patch.currentUser) {
    state.currentUser = { ...state.currentUser, ...patch.currentUser }
  }
  if (patch.contactRemarks) {
    state.contactRemarks = patch.contactRemarks
  }
  if (Array.isArray(patch.favoriteStickers)) {
    state.favoriteStickers = patch.favoriteStickers
  }
  if (patch.sessionHistoryMeta !== undefined && patch.sessionHistoryMeta !== null) {
    state.sessionHistoryMeta[sessionId] = patch.sessionHistoryMeta
  }
  if (patch.typingUsers !== undefined) {
    if (patch.typingUsers) {
      state.typingBySession[sessionId] = patch.typingUsers
    } else {
      delete state.typingBySession[sessionId]
    }
  }
  if (patch.themeMode !== undefined) {
    state.themeMode = normalizeThemeMode(patch.themeMode)
    applyThemeMode(state.themeMode, { persist: false })
  }
  if (patch.lastShakenAt) {
    state.lastShakenAt = patch.lastShakenAt
  }
  if (patch.lastNudgeTs !== undefined) {
    state.lastNudgeTs = patch.lastNudgeTs
    state.lastNudgeTargetName = patch.lastNudgeTargetName || ''
  }
  if (patch.toast?.message && patch.toast.ts && patch.toast.ts > lastPopoutToastTs) {
    lastPopoutToastTs = patch.toast.ts
    showToast(patch.toast.message)
  }
  const active = state.sessions.find((s) => s.id === sessionId)
  if (active && typeof document !== 'undefined') {
    const title = getSessionTitle(active)
    if (title) document.title = title
  }
}

async function popoutChatSession(sessionId) {
  if (!sessionId) return
  try {
    await selectSession(sessionId)
    if (!isElectronEnv || !window.electronAPI?.openChatPopoutWindow) {
      return
    }
    activePopoutSessions.add(sessionId)
    ensurePopoutWatcher()
    if (!state.popoutSessionIds.includes(sessionId)) {
      state.popoutSessionIds = [...state.popoutSessionIds, sessionId]
    }
    if (state.activeSessionId === sessionId) {
      state.activeSessionId = null
    }
    const session = state.sessions.find((s) => s.id === sessionId)
    const title = session ? getSessionTitle(session) : '聊天窗口'
    const res = await window.electronAPI.openChatPopoutWindow({
      sessionId,
      title,
      initState: buildPopoutStatePayload(sessionId, { forceFull: true })
    })
    if (res && res.ok === false) {
      activePopoutSessions.delete(sessionId)
      state.popoutSessionIds = state.popoutSessionIds.filter((id) => id !== sessionId)
      showToast(`打开独立窗口失败: ${res.error || '未知错误'}`)
    }
  } catch (err) {
    activePopoutSessions.delete(sessionId)
    state.popoutSessionIds = state.popoutSessionIds.filter((id) => id !== sessionId)
    showToast(`打开独立窗口失败: ${err?.message || '未知错误'}`)
  }
}

async function initChatPopoutWindowState(sessionId) {
  if (!sessionId) return
  state.activeNav = 'messages'
  state.activeSessionId = sessionId
  state.initialized = true
  try {
    const init = await window.electronAPI?.getChatPopoutInitState?.(sessionId)
    if (init) {
      applyPopoutStatePatch(sessionId, init)
    }
    window.electronAPI?.onChatPopoutStateUpdated?.((patch) => {
      applyPopoutStatePatch(sessionId, patch)
    })
  } catch {
    // ignore
  }
}

function popoutAction(type, fn) {
  if (!isChatPopoutWindow) return fn
  return (...args) => {
    const sourceSessionId = state.activeSessionId || ''
    if (type === 'sendMessage') {
      const payload = args[0] && typeof args[0] === 'object' ? args[0] : {}
      return window.electronAPI?.dispatchChatPopoutAction?.({
        type,
        sourceSessionId,
        args: toPlainData([payload, sourceSessionId])
      })
    }
    if (type === 'addMembersToActiveSession') {
      return window.electronAPI?.dispatchChatPopoutAction?.({
        type,
        sourceSessionId,
        args: toPlainData([args[0], sourceSessionId])
      })
    }
    return window.electronAPI?.dispatchChatPopoutAction?.({
      type,
      sourceSessionId,
      args: toPlainData(args)
    })
  }
}

export function useImStore() {
  return {
    state,
    totalUnread,
    totalUnreadBadge,
    activeSession,
    selectedContact,
    selectContact,
    sortedSessions,
    filteredContacts,
    hasUnreadUpdate,
    checkForUpdates,
    ignoreUpdateVersion,
    dismissUpdateModal,
    initStore,
    initSettingsWindowState,
    initChatPopoutWindowState,
    popoutChatSession,
    openSettings: popoutAction('openSettings', openSettings),
    openSupportModal,
    openChatFilesModal,
    resendMessage: popoutAction('resendMessage', resendMessage),
    retryInitStore,
    skipInitAndEnter,
    completeOnboarding,
    selectSession,
    sendTypingStatus: popoutAction('sendTypingStatus', sendTypingStatus),
    setSessionDraft,
    getSessionDraft,
    openOrCreateDm,
    createGroupChat,
    addMembersToActiveSession: popoutAction('addMembersToActiveSession', addMembersToActiveSession),
    sendMessage: popoutAction('sendMessage', sendMessage),
    forwardMessageToTargets: popoutAction('forwardMessageToTargets', forwardMessageToTargets),
    forwardMessagesToTargets: popoutAction('forwardMessagesToTargets', forwardMessagesToTargets),
    recallMessage: popoutAction('recallMessage', recallMessage),
    deleteMessage: popoutAction('deleteMessage', deleteMessage),
    togglePinGroupMessage: popoutAction('togglePinGroupMessage', togglePinGroupMessage),
    updateProfile,
    applyServerSettings,
    lockScreen,
    unlockScreen,
    resetLocalCache,
    getContactById,
    getContactDisplayName,
    setContactRemark: popoutAction('setContactRemark', setContactRemark),
    deleteFriend,
    pruneInactiveContacts,
    getPeerForDm,
    getSessionTitle,
    getSenderDisplayName,
    getSessionMessages,
    getLastMessage,
    getMessagePreview,
    showToast,
    addFavoriteSticker: popoutAction('addFavoriteSticker', addFavoriteSticker),
    removeFavoriteSticker: popoutAction('removeFavoriteSticker', removeFavoriteSticker),
    moveFavoriteStickerToTop: popoutAction('moveFavoriteStickerToTop', moveFavoriteStickerToTop),
    toggleMuteSession,
    toggleSessionUnread,
    toggleSessionPin,
    hideSession,
    clearSessionMessages,
    deleteSession,
    clearSessionMention: popoutAction('clearSessionMention', clearSessionMention),
    refreshNetworkAndPeers,
    sendNudge: popoutAction('sendNudge', sendNudge),
    silentRecallNudge: popoutAction('silentRecallNudge', silentRecallNudge),
    removeMemberFromGroup: popoutAction('removeMemberFromGroup', removeMemberFromGroup),
    dissolveGroup: popoutAction('dissolveGroup', dissolveGroup),
    leaveGroup: popoutAction('leaveGroup', leaveGroup),
    updateGroupAnnouncement: popoutAction('updateGroupAnnouncement', updateGroupAnnouncement),
    updateGroupName: popoutAction('updateGroupName', updateGroupName),
    createLanPoll,
    submitLanPollVote,
    closeLanPoll,
    deleteLanPoll,
    setRemoteSignalListener,
    requestRemoteControl: popoutAction('requestRemoteControl', requestRemoteControl),
    inviteRemoteAssist: popoutAction('inviteRemoteAssist', inviteRemoteAssist),
    acceptRemoteRequest,
    rejectRemoteRequest,
    sendRemoteSignal,
    toggleHostRemoteControl,
    stopRemoteSession,
    uploadGroupFile: popoutAction('uploadGroupFile', uploadGroupFile),
    downloadGroupFile: popoutAction('downloadGroupFile', downloadGroupFile),
    deleteGroupFile: popoutAction('deleteGroupFile', deleteGroupFile),
    requestGroupSync: popoutAction('requestGroupSync', requestGroupSync),
    exportBackupData,
    exportBackupDataAsync,
    importBackupData,
    restoreFromDiskChatStore,
    loadMoreSessionMessages: popoutAction('loadMoreSessionMessages', loadMoreSessionMessages),
    addPendingImage,
    removePendingImage,
    clearPendingImages,
    addPendingFile,
    removePendingFile,
    clearPendingFiles
  }
}
