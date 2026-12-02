import { reactive, computed, watch } from 'vue'
import { dbGet, dbSet, dbClearAll } from '../utils/db'
import { createMockState } from '../services/mockData'
import { imClient } from '../services/imClient'
import { isNativeElinkUser, sortContactsByElinkAndAlpha } from '../utils/contacts'
import { isVersionOlderThan } from '../utils/version'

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
  onboarded: true,
  showOnboarding: false,
  mode: isElectronEnv ? 'lan' : 'mock', // 'lan' (serverless P2P) | 'live' (WS server) | 'mock' (demo)
  connectionStatus: isElectronEnv ? 'lan' : 'mock', // 'lan' | 'mock' | 'connected' | 'connecting' | 'reconnecting' | 'disconnected'
  serverUrl: `ws://${defaultHost}:3001`,

  activeNav: 'messages', // 'messages' | 'contacts'
  searchQuery: '',
  activeSessionId: null,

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
  sessions: [],
  messagesBySession: {},

  // Modals & drawers & lock
  showCreateChatModal: false,
  createChatPreset: 'group', // 'group' | 'add-to-session'
  showSettingsModal: false,
  settingsTab: 'system',
  showSponsorModal: false,
  profileModalUser: null,
  forwardTargetMsg: null,
  portConflictInfo: null,
  lastShakenAt: 0,
  lastNudgeTs: 0,
  lastNudgeTargetName: '',
  showHistoryDrawer: false,
  favoriteStickers: [],
  previewImageUrl: '',
  pendingScreenshot: '',
  isLocked: false,
  lockPassword: '',
  toastMessage: '',
  isMaximized: false
})

let toastTimer = null
let listenersBound = false

function showToast(msg) {
  state.toastMessage = msg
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

    if (peer?.name) s.name = peer.name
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
  return peer?.name || session.name || '内网同事'
}

function getSenderDisplayName(msg) {
  if (!msg) return ''
  if (msg.senderId === state.currentUser.id) {
    return `${state.currentUser.name} (我)`
  }
  return getContactById(msg.senderId)?.name || msg.senderName || '内网同事'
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
  if (msg.msgType === 'system') return msg.content
  if (msg.msgType === 'shake') return `${msg.senderId === state.currentUser.id ? '你' : getSenderDisplayName(msg)} 发送了窗口抖动`
  const prefix =
    session?.type === 'group' && msg.senderId !== state.currentUser.id
      ? `${getSenderDisplayName(msg)}: `
      : ''
  if (msg.msgType === 'image') return `${prefix}[图片]`
  if (msg.msgType === 'file') return `${prefix}[文件] ${msg.fileName || ''}`
  return `${prefix}${msg.content}`
}

async function persistAll() {
  const isMock = state.mode === 'mock'
  await Promise.all([
    dbSet(STORAGE_KEYS.PROFILE, {
      currentUser: state.currentUser,
      mode: state.mode,
      serverUrl: state.serverUrl,
      onboarded: state.onboarded
    }),
    dbSet(STORAGE_KEYS.CONTACTS, state.contacts),
    dbSet(isMock ? STORAGE_KEYS.MOCK_SESSIONS : STORAGE_KEYS.SESSIONS, state.sessions),
    dbSet(isMock ? STORAGE_KEYS.MOCK_MESSAGES : STORAGE_KEYS.MESSAGES, state.messagesBySession),
    dbSet(STORAGE_KEYS.STICKERS, state.favoriteStickers)
  ])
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
  return {
    id: session.id,
    type: 'group',
    name: session.name,
    ownerId: session.ownerId || memberIds[0] || '',
    announcement: session.announcement || '',
    groupFiles,
    memberIds,
    updatedAt: session.updatedAt || Date.now()
  }
}

function mergeGroupFiles(session, incomingFiles = []) {
  if (!session || !Array.isArray(incomingFiles) || incomingFiles.length === 0) return
  session.groupFiles = Array.isArray(session.groupFiles) ? session.groupFiles : []
  const existingIds = new Set(session.groupFiles.map((f) => f.id))
  let added = false
  for (const f of incomingFiles) {
    if (f?.id && !existingIds.has(f.id)) {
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
      status: 'online',
      avatarColor: '#2F7CF6'
    }
    state.contacts.push(senderContact)
  } else if (senderContact && senderIp && !senderContact.ip) {
    senderContact.ip = senderIp
    senderContact.online = true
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
    const isDmMeta = msg.sessionMeta.type === 'dm'
    session = {
      ...msg.sessionMeta,
      // Note: sender's sessionMeta.peerIp is our own IP for DM, so always use senderIp for DM!
      peerIp: isDmMeta ? senderIp : (isSelfIp(msg.sessionMeta.peerIp) ? '' : msg.sessionMeta.peerIp || ''),
      unreadCount: 0,
      hasMention: false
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
    session.hidden = false
    if (session.type === 'group' && Array.isArray(msg.sessionMeta?.groupFiles)) {
      mergeGroupFiles(session, msg.sessionMeta.groupFiles)
    }
    if (session.type === 'dm') {
      if (senderIp && isSelfIp(session.peerIp)) {
        session.peerIp = senderIp
      } else if (senderIp && !session.peerIp) {
        session.peerIp = senderIp
      }
      if (senderContact?.name || msg.senderName) {
        session.name = senderContact?.name || msg.senderName
      }
      if (senderIp) session.peerIp = senderIp
    }
  }

  if (!state.messagesBySession[msg.sessionId]) {
    state.messagesBySession[msg.sessionId] = []
  }
  const list = state.messagesBySession[msg.sessionId]
  if (!list.some((m) => m.id === msg.id)) {
    list.push(msg)
  }

  if (session) {
    session.updatedAt = msg.timestamp
    const isIncoming = msg.senderId !== state.currentUser.id && msg.msgType !== 'system'
    if (msg.msgType === 'shake' && msg.senderId !== state.currentUser.id) {
      state.lastShakenAt = Date.now()
      if (typeof window !== 'undefined' && window.electronAPI?.shakeWindow) {
        window.electronAPI.shakeWindow()
      }
    }
    if (msg.msgType === 'system' && typeof msg.content === 'string' && msg.content.includes('拍了拍')) {
      const m = msg.content.match(/“([^”]+)”/)
      state.lastNudgeTargetName = m ? m[1] : ''
      state.lastNudgeTs = Date.now()
      const isNudgingMe =
        msg.senderId !== state.currentUser.id &&
        (msg.nudgeTargetId === state.currentUser.id || (m && m[1] === state.currentUser.name))
      if (isNudgingMe && typeof window !== 'undefined' && window.electronAPI?.triggerScreenCrack) {
        window.electronAPI.triggerScreenCrack(msg.content)
      }
    }
    const windowFocused = typeof document !== 'undefined' ? document.hasFocus() : true
    if (isIncoming && (state.activeSessionId !== msg.sessionId || !windowFocused)) {
      session.unreadCount = (session.unreadCount || 0) + 1
      const mentionedAll = Array.isArray(msg.mentions) && msg.mentions.includes('all')
      const mentionedMe =
        (Array.isArray(msg.mentions) && msg.mentions.includes(state.currentUser.id)) ||
        (typeof msg.content === 'string' && msg.content.includes(`@${state.currentUser.name}`))
      if (mentionedAll || mentionedMe) {
        session.hasMention = true
        session.mentionLabel = mentionedAll ? '[@所有人]' : '[有人@我]'
        session.mentionMessageId = msg.id
      }
      const preview = getMessagePreview(msg, session)
      triggerDesktopNotification(getSessionTitle(session), preview, session.id)
    } else if (isIncoming && state.activeSessionId === msg.sessionId && windowFocused) {
      sendReadReceipt(session)
    }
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
    persistAll()
  }
}

function handleReadAck({ sessionId, readerId, messageIds }) {
  let list = state.messagesBySession[sessionId]
  if (!list && readerId) {
    const dmSession = findExistingDmSession(readerId)
    if (dmSession) list = state.messagesBySession[dmSession.id]
  }
  if (!Array.isArray(list)) return
  let changed = false
  for (const m of list) {
    if (m.senderId === state.currentUser.id && !m.recalled && m.msgType !== 'system') {
      if (Array.isArray(messageIds) && messageIds.length > 0 && !messageIds.includes(m.id)) {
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
  if (changed) persistAll()
}

function mergeLanPeers(peers = []) {
  const selfEntry = { ...state.currentUser, online: true }
  const liveMap = new Map()
  for (const p of peers) {
    if (p.id !== state.currentUser.id) {
      liveMap.set(p.id, { ...p, online: true })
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
    if (seenIds.has(old.id)) continue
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
    mergedContacts.push({ ...old, online: false })
  }

  state.contacts = mergedContacts
  for (const s of state.sessions) {
    if (s.type !== 'dm') continue
    let peer = getPeerForDm(s)
    if (!peer && s.name && !['内网同事', 'Admin', 'Administrator'].includes(s.name)) {
      peer = state.contacts.find((c) => c.id !== state.currentUser.id && c.name === s.name) || null
    }
    if (peer) {
      if (peer.name && !['Admin', 'Administrator'].includes(peer.name)) {
        s.name = peer.name
      } else if (!s.name && peer.name) {
        s.name = peer.name
      }
      if (peer.ip) s.peerIp = peer.ip
      if (!(s.memberIds || []).includes(state.currentUser.id) || !(s.memberIds || []).includes(peer.id)) {
        s.memberIds = [state.currentUser.id, peer.id]
      }
    }
  }
  deduplicateDmSessions()
  dbSet(STORAGE_KEYS.CONTACTS, state.contacts)
  resendOfflineMessages()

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

async function resendOfflineMessages() {
  if (state.mode !== 'lan' || !window.electronAPI?.sendLanEvent) return
  let resentAny = false
  for (const s of state.sessions) {
    if (s.type !== 'dm') continue
    const peer = getPeerForDm(s)
    if (!peer || !peer.online) continue
    const list = state.messagesBySession[s.id] || []
    for (const m of list) {
      if (m.pendingOffline && m.senderId === state.currentUser.id) {
        const memberIds = [state.currentUser.id, peer.id]
        const sessionMeta = {
          id: s.id,
          type: 'dm',
          name: state.currentUser.name,
          peerIp: peer.ip || s.peerIp || '',
          memberIds,
          updatedAt: m.timestamp
        }
        try {
          const res = await window.electronAPI.sendLanEvent(toPlainData(memberIds), {
            type: 'message:new',
            data: toPlainData({ ...m, sessionMeta })
          })
          if (res?.ok) {
            m.pendingOffline = false
            m.status = 'sent'
            resentAny = true
          }
        } catch {
          // keep pending
        }
      }
    }
  }
  if (resentAny) {
    persistAll()
    showToast('对方已上线，离线消息已自动重发')
  }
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
    dbSet(STORAGE_KEYS.CONTACTS, state.contacts)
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
      selectSession(sid)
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
      else if (payload.type === 'message:read_ack') handleReadAck(payload.data)
      else if (payload.type === 'session:created') {
        const s = payload.data
        if (s) {
          const existing = state.sessions.find((x) => x.id === s.id)
          if (!existing) {
            state.sessions.unshift({ ...s, unreadCount: 0, hasMention: false })
            state.messagesBySession[s.id] = state.messagesBySession[s.id] || []
            persistAll()
          } else if (Array.isArray(s.memberIds)) {
            existing.memberIds = s.memberIds
            if (s.ownerId && !existing.ownerId) existing.ownerId = s.ownerId
            if (s.announcement !== undefined && existing.announcement === undefined) {
              existing.announcement = s.announcement
            }
            if (Array.isArray(s.groupFiles)) {
              mergeGroupFiles(existing, s.groupFiles)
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
          (session.memberIds || []).includes(requesterId) &&
          window.electronAPI?.sendLanEvent
        ) {
          window.electronAPI.sendLanEvent([requesterId], {
            type: 'session:sync_response',
            data: {
              sessionId: session.id,
              sessionMeta: buildGroupSessionMeta(session)
            }
          })
        }
      } else if (payload.type === 'session:sync_response') {
        const { sessionId, sessionMeta } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session && session.type === 'group' && sessionMeta) {
          if (Array.isArray(sessionMeta.groupFiles)) {
            mergeGroupFiles(session, sessionMeta.groupFiles)
          }
          if (sessionMeta.name && sessionMeta.updatedAt > (session.updatedAt || 0)) {
            session.name = sessionMeta.name
          }
          if (sessionMeta.announcement !== undefined && !session.announcement && sessionMeta.announcement) {
            session.announcement = sessionMeta.announcement
          }
          persistAll()
        }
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
        const { sessionId, fileId, operatorId } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session && fileId && Array.isArray(session.groupFiles)) {
          const target = session.groupFiles.find((f) => f.id === fileId)
          const ownerId = session.ownerId || session.memberIds?.[0]
          if (target && (operatorId === ownerId || operatorId === target.uploaderId)) {
            session.groupFiles = session.groupFiles.filter((f) => f.id !== fileId)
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
        const { sessionId, memberId, memberIds, operatorName } = payload.data || {}
        const idx = state.sessions.findIndex((s) => s.id === sessionId)
        if (idx !== -1) {
          if (memberId === state.currentUser.id) {
            const removedName = state.sessions[idx].name || '群聊'
            state.sessions.splice(idx, 1)
            if (state.activeSessionId === sessionId) {
              state.activeSessionId = state.sessions[0]?.id || ''
            }
            showToast(`你已被 ${operatorName || '群主'} 移出「${removedName}」`)
          } else if (Array.isArray(memberIds)) {
            state.sessions[idx].memberIds = memberIds
          }
          persistAll()
        }
      } else if (payload.type === 'session:member_left') {
        const { sessionId, memberId, memberIds } = payload.data || {}
        const session = state.sessions.find((s) => s.id === sessionId)
        if (session) {
          if (Array.isArray(memberIds)) {
            session.memberIds = memberIds
          } else if (memberId) {
            session.memberIds = (session.memberIds || []).filter((id) => id !== memberId)
          }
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
      state.pendingScreenshot = dataUrl
      if (!state.activeSessionId) {
        showToast('已捕获屏幕截图，请选择聊天会话后发送')
      }
    })

    if (window.electronAPI.onCompatPortConflict) {
      window.electronAPI.onCompatPortConflict((info) => {
        state.portConflictInfo = info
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
  }
}

async function initStore() {
  bindClientEvents()
  const savedProfile = await dbGet(STORAGE_KEYS.PROFILE, null)

  let runtimeVersion = ''
  if (window.electronAPI) {
    try {
      const [cfg, info, lanStatus] = await Promise.all([
        window.electronAPI.getDesktopConfig(),
        window.electronAPI.getDesktopInfo(),
        window.electronAPI.getLanStatus()
      ])
      runtimeVersion = info?.version || ''
      state.lockPassword = cfg.lockPassword || ''
      if (cfg.lockEnabled && cfg.lockPassword) {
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
  } else {
    state.mode = isElectronEnv ? 'lan' : 'mock'
  }
  if (runtimeVersion) {
    state.currentUser.appVersion = runtimeVersion
  }

  const savedContacts = await dbGet(STORAGE_KEYS.CONTACTS, [])
  const savedSessions = await dbGet(
    state.mode === 'mock' ? STORAGE_KEYS.MOCK_SESSIONS : STORAGE_KEYS.SESSIONS,
    []
  )
  const savedMessages = await dbGet(
    state.mode === 'mock' ? STORAGE_KEYS.MOCK_MESSAGES : STORAGE_KEYS.MESSAGES,
    {}
  )
  const savedStickers = await dbGet(STORAGE_KEYS.STICKERS, [])
  state.favoriteStickers = Array.isArray(savedStickers) ? savedStickers : []

  if (window.electronAPI?.updateLanUser) {
    await window.electronAPI.updateLanUser(toPlainData(state.currentUser))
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
    state.contacts = (Array.isArray(savedContacts) ? savedContacts : []).map((c) => ({
      ...c,
      online: c.id === state.currentUser.id
    }))
    state.sessions = savedSessions
    state.messagesBySession = savedMessages
    deduplicateDmSessions()
    state.connectionStatus = 'lan'
    await window.electronAPI.updateLanUser(toPlainData(state.currentUser))
    const peers = await window.electronAPI.getLanPeers()
    mergeLanPeers(peers)
  } else {
    state.sessions = savedSessions
    state.messagesBySession = savedMessages
    imClient.connectLive(state.serverUrl, state.currentUser)
  }

  const needsOnboarding = !savedProfile?.currentUser || savedProfile.onboarded !== true
  state.onboarded = !needsOnboarding
  state.showOnboarding = needsOnboarding
  state.initialized = true
  await persistAll()
}

function completeOnboarding(profileData = {}) {
  updateProfile(profileData)
  state.onboarded = true
  state.showOnboarding = false
  persistAll()
}

function sendReadReceipt(session) {
  if (!session) return
  if (state.mode === 'live') {
    imClient.send('message:read', { sessionId: session.id })
  } else if (state.mode === 'lan' && window.electronAPI) {
    window.electronAPI.sendLanEvent(toPlainData(session.memberIds), {
      type: 'message:read_ack',
      data: { sessionId: session.id, readerId: state.currentUser.id }
    })
  }
}

function selectSession(sessionId) {
  state.activeNav = 'messages'
  state.activeSessionId = sessionId
  const session = state.sessions.find((s) => s.id === sessionId)
  if (session) {
    session.unreadCount = 0
    session.hasMention = false
    sendReadReceipt(session)
    if (session.type === 'group') {
      requestGroupSync(session.id, false)
    }
    persistAll()
  }
}

function makeDmId(uidA, uidB) {
  return 'dm-' + [uidA, uidB].sort().join('__')
}

function openOrCreateDm(contact) {
  if (!contact || contact.id === state.currentUser.id) return
  const existing = findExistingDmSession(contact.id, contact.ip)
  if (existing) {
    existing.hidden = false
    if (contact.name) existing.name = contact.name
    if (contact.ip) existing.peerIp = contact.ip
    if (!(existing.memberIds || []).includes(contact.id) || !(existing.memberIds || []).includes(state.currentUser.id)) {
      existing.memberIds = [state.currentUser.id, contact.id]
    }
    selectSession(existing.id)
    return
  }

  if (state.mode === 'live') {
    imClient.send('session:create', {
      type: 'dm',
      memberIds: [contact.id],
      targetPeer: contact
    })
    state.activeNav = 'messages'
    return
  }

  if (!state.contacts.some((c) => c.id === contact.id)) {
    state.contacts.push(contact)
  }
  const id = makeDmId(state.currentUser.id, contact.id)
  const newSession = {
    id,
    type: 'dm',
    name: contact.name || '',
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

  if (state.mode === 'lan' && window.electronAPI) {
    window.electronAPI.sendLanEvent(toPlainData(uniqueIds), { type: 'session:created', data: toPlainData(session) })
    window.electronAPI.sendLanEvent(toPlainData(uniqueIds), { type: 'message:new', data: toPlainData(sysMsg) })
  }

  selectSession(groupId)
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
  session.updatedAt = Date.now()
  const names = freshIds.map((id) => getContactById(id)?.name || id).join('、')
  const sysMsg = {
    id: `sys-${Date.now()}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 邀请 ${names} 加入了群聊`,
    timestamp: Date.now()
  }
  state.messagesBySession[session.id].push(sysMsg)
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
  session.memberIds = nextMembers
  session.updatedAt = Date.now()

  const targetName = getContactById(memberId)?.name || memberId
  const sysMsg = {
    id: `sys-${Date.now()}`,
    sessionId: session.id,
    senderId: 'system',
    senderName: '系统',
    msgType: 'system',
    content: `${state.currentUser.name} 将 ${targetName} 移出了群聊`,
    timestamp: Date.now()
  }
  state.messagesBySession[session.id] = state.messagesBySession[session.id] || []
  state.messagesBySession[session.id].push(sysMsg)

  if (state.mode === 'lan' && window.electronAPI) {
    window.electronAPI.sendLanEvent(toPlainData(prevMembers), {
      type: 'session:member_removed',
      data: {
        sessionId: session.id,
        memberId,
        memberIds: toPlainData(nextMembers),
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
        memberIds: toPlainData(remainingMembers)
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
  filePath = '',
  fileName = '',
  fileSize = 0,
  mimeType = '',
  quote = null,
  mentions = [],
  nudgeTargetId = ''
}) {
  const session = state.sessions.find((s) => s.id === (targetSessionId || state.activeSessionId))
  if (!session) return

  let finalContent = content
  let fileUrl = ''

  if (state.mode === 'live' && (msgType === 'image' || msgType === 'file') && content.startsWith('data:')) {
    const uploaded = await imClient.uploadDataUrl(fileName, content)
    fileUrl = uploaded.url
    if (msgType === 'image') finalContent = uploaded.url
  }

  const msg = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sessionId: session.id,
    senderId: state.currentUser.id,
    senderName: state.currentUser.name,
    groupId: session.type === 'group' ? session.id : '',
    msgType,
    content: finalContent,
    filePath: filePath || '',
    savedLocalPath: filePath || '',
    fileName,
    fileSize,
    mimeType,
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
        ? {
            id: session.id,
            type: 'group',
            name: session.name,
            ownerId: session.ownerId || memberIds[0] || '',
            announcement: session.announcement || '',
            groupFiles: toPlainData(session.groupFiles || []),
            memberIds,
            updatedAt: session.updatedAt
          }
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
      persistAll()
      showToast('对方当前不在线，消息已暂存，上线后自动重发')
      return
    }

    const res = await window.electronAPI.sendLanEvent(lanTargetIds, {
      type: 'message:new',
      data: toPlainData({ ...msg, savedLocalPath: '', sessionMeta })
    })
    if (session.type === 'dm' && !res?.ok) {
      msg.status = 'failed'
      msg.pendingOffline = true
      persistAll()
      showToast('对方未收到（可能已离线），消息已暂存待重发')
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

async function forwardMessageToTargets(msg, targets = []) {
  if (!msg || !Array.isArray(targets) || targets.length === 0) return 0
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

    if (msg.msgType === 'image') {
      await sendMessage({
        targetSessionId: sessionId,
        msgType: 'image',
        content: msg.content || msg.fileUrl || '',
        fileName: msg.fileName || `forward-${Date.now()}.png`,
        fileSize: msg.fileSize || 0,
        mimeType: msg.mimeType || 'image/png'
      })
      sentCount += 1
    } else if (msg.msgType === 'file') {
      await sendMessage({
        targetSessionId: sessionId,
        msgType: 'file',
        content: msg.content || '',
        filePath: msg.savedLocalPath || msg.filePath || '',
        fileName: msg.fileName || '转发文件',
        fileSize: msg.fileSize || 0,
        mimeType: msg.mimeType || ''
      })
      sentCount += 1
    } else {
      await sendMessage({
        targetSessionId: sessionId,
        msgType: 'text',
        content: msg.content || ''
      })
      sentCount += 1
    }
  }

  if (sentCount > 0) {
    showToast(`已转发至 ${sentCount} 个会话`)
  }
  return sentCount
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
    persistAll()
    const session = state.sessions.find((s) => s.id === sessionId)
    if (state.mode === 'lan' && session && window.electronAPI) {
      window.electronAPI.sendLanEvent(toPlainData(session.memberIds), {
        type: 'message:recalled',
        data: { sessionId, messageId, recalledBy: state.currentUser.name }
      })
    }
  }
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

function lockScreen() {
  if (!state.lockPassword) {
    showToast('请先在“系统设置”中设置锁屏密码')
    state.showSettingsModal = true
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
  state.onboarded = false
  await persistAll()
  showToast('本地聊天缓存已重置（重启后将展示首次引导）')
}

const totalUnread = computed(() =>
  state.sessions.reduce((sum, s) => sum + (s.muted ? 0 : s.unreadCount || 0), 0)
)

const totalUnreadBadge = computed(() =>
  state.sessions.reduce((sum, s) => sum + (s.unreadCount || 0), 0)
)

const activeSession = computed(
  () => state.sessions.find((s) => s.id === state.activeSessionId) || null
)

const sortedSessions = computed(() => {
  const q = state.searchQuery.trim().toLowerCase()
  return [...state.sessions]
    .filter((s) => (q ? true : !s.hidden))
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

const filteredContacts = computed(() => {
  const q = state.searchQuery.trim().toLowerCase()
  const list = state.contacts
    .filter((c) => c.id !== state.currentUser.id)
    .filter((c) => {
      if (!q) return true
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.empId || '').toLowerCase().includes(q) ||
        (c.dept || '').toLowerCase().includes(q) ||
        (c.ip || '').toLowerCase().includes(q)
      )
    })
  return sortContactsByElinkAndAlpha(list)
})

const unreadTrayPayload = computed(() => {
  const items = state.sessions
    .filter((s) => !s.muted && (s.unreadCount || 0) > 0)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .map((s) => {
      const last = getLastMessage(s.id)
      return {
        sessionId: s.id,
        title: getSessionTitle(s),
        count: s.unreadCount || 0,
        preview: last ? getMessagePreview(last, s) : '新消息'
      }
    })
  return {
    count: totalUnread.value,
    items
  }
})

watch(
  () => state.previewImageUrl,
  (url) => {
    if (url && typeof window !== 'undefined' && window.electronAPI?.openImageWindow) {
      window.electronAPI.openImageWindow(url)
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
  dbSet(STORAGE_KEYS.STICKERS, state.favoriteStickers)
  showToast('已添加到收藏表情')
}

function removeFavoriteSticker(index) {
  if (index >= 0 && index < state.favoriteStickers.length) {
    state.favoriteStickers.splice(index, 1)
    dbSet(STORAGE_KEYS.STICKERS, state.favoriteStickers)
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
  persistAll()
  showToast('已清空聊天记录')
}

function deleteSession(sessionId) {
  state.sessions = state.sessions.filter((x) => x.id !== sessionId)
  delete state.messagesBySession[sessionId]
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
  const text = `${state.currentUser.name} 拍了拍 “${targetUser.name}”${suffix}`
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

  const members = toPlainData((session.memberIds || []).filter((id) => !String(id).startsWith('ipmsg-')))
  if (state.mode === 'lan' && window.electronAPI && members.length > 0) {
    const groupMeta = buildGroupSessionMeta(session)
    window.electronAPI.sendLanEvent(members, {
      type: 'session:group_file_removed',
      data: {
        sessionId: session.id,
        fileId,
        operatorId: state.currentUser.id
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
      sessions: toPlainData(state.sessions),
      messagesBySession: toPlainData(state.messagesBySession),
      favoriteStickers: toPlainData(state.favoriteStickers)
    }
  }
}

async function importBackupData(backup) {
  const payload = backup?.data
  if (!payload || !Array.isArray(payload.sessions) || typeof payload.messagesBySession !== 'object') {
    throw new Error('备份文件格式无效')
  }
  if (payload.profile) {
    updateProfile(payload.profile)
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
  const existingSessionMap = new Map(state.sessions.map((s) => [s.id, s]))
  for (const s of payload.sessions) {
    if (!s?.id) continue
    if (!existingSessionMap.has(s.id)) {
      state.sessions.push(s)
      existingSessionMap.set(s.id, s)
    } else if (s.type === 'group' && Array.isArray(s.groupFiles)) {
      mergeGroupFiles(existingSessionMap.get(s.id), s.groupFiles)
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
  await persistAll()
  showToast('备份记录已成功导入并合并')
}

export function useImStore() {
  return {
    state,
    totalUnread,
    totalUnreadBadge,
    activeSession,
    sortedSessions,
    filteredContacts,
    initStore,
    completeOnboarding,
    selectSession,
    openOrCreateDm,
    createGroupChat,
    addMembersToActiveSession,
    sendMessage,
    forwardMessageToTargets,
    recallMessage,
    updateProfile,
    applyServerSettings,
    lockScreen,
    unlockScreen,
    resetLocalCache,
    getContactById,
    getPeerForDm,
    getSessionTitle,
    getSenderDisplayName,
    getSessionMessages,
    getLastMessage,
    getMessagePreview,
    showToast,
    addFavoriteSticker,
    removeFavoriteSticker,
    toggleMuteSession,
    toggleSessionUnread,
    toggleSessionPin,
    hideSession,
    clearSessionMessages,
    deleteSession,
    clearSessionMention,
    refreshNetworkAndPeers,
    sendNudge,
    removeMemberFromGroup,
    dissolveGroup,
    leaveGroup,
    updateGroupAnnouncement,
    updateGroupName,
    uploadGroupFile,
    downloadGroupFile,
    deleteGroupFile,
    requestGroupSync,
    exportBackupData,
    importBackupData
  }
}
