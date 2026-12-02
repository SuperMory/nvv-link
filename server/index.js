const http = require('http')
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const { WebSocketServer } = require('ws')

function getLocalIPv4List() {
  const interfaces = os.networkInterfaces()
  const ips = []
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address)
      }
    }
  }
  return ips
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
}

function startImServer(options = {}) {
  const PORT = Number(options.port || process.env.PORT || 3001)
  const HOST = options.host || process.env.HOST || '0.0.0.0'
  const DATA_DIR = path.resolve(options.dataDir || process.env.DATA_DIR || path.join(__dirname, 'data'))
  const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')
  const DB_FILE = path.join(DATA_DIR, 'db.json')
  const WEB_DIR = path.resolve(options.webDir || path.join(__dirname, '../dist-web'))

  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })

  function loadDb() {
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8')
        const parsed = JSON.parse(raw)
        return {
          users: parsed.users || {},
          sessions: parsed.sessions || {},
          messages: parsed.messages || {}
        }
      } catch (err) {
        console.error('[DB] Failed to parse db.json, initializing fresh store:', err.message)
      }
    }
    return {
      users: {},
      sessions: {
        'group-intranet-all': {
          id: 'group-intranet-all',
          type: 'group',
          name: '内网全员沟通群',
          memberIds: [],
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      },
      messages: {
        'group-intranet-all': []
      }
    }
  }

  const db = loadDb()
  let saveTimer = null

  function flushSave() {
    try {
      const tmp = `${DB_FILE}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8')
      fs.renameSync(tmp, DB_FILE)
    } catch (err) {
      console.error('[DB] Save error:', err.message)
    }
  }

  function scheduleSave() {
    if (saveTimer) return
    saveTimer = setTimeout(() => {
      saveTimer = null
      flushSave()
    }, 300)
  }

  const onlineSockets = new Map() // userId -> Set<WebSocket>

  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

    if (reqUrl.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(
        JSON.stringify({
          ok: true,
          service: 'nvv-link-server',
          uptime: Math.floor(process.uptime()),
          ips: getLocalIPv4List(),
          port: PORT,
          onlineUsers: onlineSockets.size
        })
      )
      return
    }

    if (reqUrl.pathname === '/api/upload' && req.method === 'POST') {
      const MAX_UPLOAD_BYTES = 50 * 1024 * 1024
      const chunks = []
      let totalBytes = 0
      let aborted = false

      req.on('data', (chunk) => {
        if (aborted) return
        totalBytes += chunk.length
        if (totalBytes > MAX_UPLOAD_BYTES) {
          aborted = true
          res.writeHead(413, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Upload payload too large' }))
          req.destroy()
          return
        }
        chunks.push(chunk)
      })

      req.on('end', () => {
        if (aborted) return
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          const { fileName, dataUrl } = body
          if (!dataUrl || typeof dataUrl !== 'string') {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Invalid upload payload' }))
            return
          }
          const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
          if (!match) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Invalid base64 dataUrl' }))
            return
          }
          const ext = path.extname(fileName || '').replace(/[^a-zA-Z0-9.]/g, '') || '.bin'
          const fileId = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`
          const buffer = Buffer.from(match[2], 'base64')
          fs.writeFileSync(path.join(UPLOAD_DIR, fileId), buffer)

          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(
            JSON.stringify({
              ok: true,
              fileId,
              url: `/uploads/${fileId}`,
              size: buffer.length
            })
          )
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: err.message }))
        }
      })
      return
    }

    if (reqUrl.pathname.startsWith('/uploads/')) {
      const safeName = path.basename(reqUrl.pathname)
      const resolvedUploadDir = path.resolve(UPLOAD_DIR)
      const filePath = path.resolve(resolvedUploadDir, safeName)
      if (!filePath.startsWith(resolvedUploadDir + path.sep) || !fs.existsSync(filePath)) {
        res.writeHead(404)
        res.end('File not found')
        return
      }
      const ext = path.extname(safeName).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'
      const downloadName = reqUrl.searchParams.get('name')
      const headers = { 'Content-Type': contentType }
      if (downloadName) {
        const cleanDownloadName = String(downloadName).replace(/[\r\n"\\/]/g, '_')
        headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(cleanDownloadName)}`
      }
      res.writeHead(200, headers)
      fs.createReadStream(filePath).pipe(res)
      return
    }

    if (fs.existsSync(WEB_DIR)) {
      const resolvedWebDir = path.resolve(WEB_DIR)
      let relPath = reqUrl.pathname === '/' ? 'index.html' : reqUrl.pathname.replace(/^\/+/, '')
      let fullPath = path.resolve(resolvedWebDir, relPath)
      if (!fullPath.startsWith(resolvedWebDir + path.sep) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        fullPath = path.join(resolvedWebDir, 'index.html')
      }
      if (fs.existsSync(fullPath)) {
        const ext = path.extname(fullPath).toLowerCase()
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
        fs.createReadStream(fullPath).pipe(res)
        return
      }
    }

    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('NVV Link Intranet IM Server is running.')
  })

  const wss = new WebSocketServer({ server, maxPayload: 30 * 1024 * 1024 })

  function sendJson(ws, type, data) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify({ type, data }))
    }
  }

  function broadcastAll(type, data) {
    const payload = JSON.stringify({ type, data })
    for (const sockets of onlineSockets.values()) {
      for (const ws of sockets) {
        if (ws.readyState === 1) ws.send(payload)
      }
    }
  }

  function broadcastToUsers(userIds, type, data) {
    const payload = JSON.stringify({ type, data })
    const seen = new Set()
    for (const uid of userIds) {
      if (seen.has(uid)) continue
      seen.add(uid)
      const sockets = onlineSockets.get(uid)
      if (!sockets) continue
      for (const ws of sockets) {
        if (ws.readyState === 1) ws.send(payload)
      }
    }
  }

  function getContactsList() {
    return Object.values(db.users).map((u) => ({
      ...u,
      online: onlineSockets.has(u.id) && onlineSockets.get(u.id).size > 0
    }))
  }

  function getUserSessions(userId) {
    return Object.values(db.sessions).filter(
      (s) => Array.isArray(s.memberIds) && s.memberIds.includes(userId)
    )
  }

  function makeDmSessionId(uidA, uidB) {
    return 'dm-' + [uidA, uidB].sort().join('__')
  }

  wss.on('connection', (ws, req) => {
    const remoteIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')
      .toString()
      .replace(/^::ffff:/, '')
    let currentUserId = null

    ws.on('message', (raw) => {
      let msg
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }

      const { type, data = {} } = msg

      if (type === 'ping') {
        sendJson(ws, 'pong', { ts: Date.now() })
        return
      }

      if (type === 'auth:login') {
        const userId = (data.id || `${data.name || 'user'}-${data.empId || remoteIp}`).trim()
        const userRecord = {
          id: userId,
          name: (data.name || '内网同事').trim(),
          empId: (data.empId || '').trim(),
          dept: (data.dept || '内网办公').trim(),
          status: data.status || 'online',
          ip: data.ip || remoteIp || '127.0.0.1',
          avatarColor: data.avatarColor || '#2F7CF6',
          lastSeen: Date.now()
        }

        db.users[userId] = userRecord
        currentUserId = userId

        if (!onlineSockets.has(userId)) {
          onlineSockets.set(userId, new Set())
        }
        onlineSockets.get(userId).add(ws)

        const allGroup = db.sessions['group-intranet-all']
        if (allGroup && !allGroup.memberIds.includes(userId)) {
          allGroup.memberIds.push(userId)
        }

        scheduleSave()

        const userSessions = getUserSessions(userId)
        const sessionMessages = {}
        for (const s of userSessions) {
          sessionMessages[s.id] = (db.messages[s.id] || []).slice(-200)
        }

        sendJson(ws, 'auth:ok', {
          user: { ...userRecord, online: true },
          contacts: getContactsList(),
          sessions: userSessions,
          messages: sessionMessages
        })

        broadcastAll('contacts:update', getContactsList())
        return
      }

      if (!currentUserId) {
        sendJson(ws, 'error', { message: 'Not authenticated' })
        return
      }

      if (type === 'user:update') {
        const existing = db.users[currentUserId]
        if (existing) {
          db.users[currentUserId] = {
            ...existing,
            name: data.name ? data.name.trim() : existing.name,
            empId: data.empId !== undefined ? data.empId.trim() : existing.empId,
            dept: data.dept !== undefined ? data.dept.trim() : existing.dept,
            status: data.status || existing.status,
            lastSeen: Date.now()
          }
          scheduleSave()
          broadcastAll('contacts:update', getContactsList())
        }
        return
      }

      if (type === 'session:create') {
        const sessionType = data.type === 'group' ? 'group' : 'dm'
        const rawMembers = Array.isArray(data.memberIds) ? data.memberIds : []
        const memberIds = Array.from(new Set([currentUserId, ...rawMembers]))

        if (data.targetPeer && data.targetPeer.name) {
          const peerId = data.targetPeer.id || `peer-${data.targetPeer.name}-${data.targetPeer.ip || 'lan'}`
          if (!db.users[peerId]) {
            db.users[peerId] = {
              id: peerId,
              name: data.targetPeer.name.trim(),
              empId: data.targetPeer.empId || '',
              dept: data.targetPeer.ip ? `IP: ${data.targetPeer.ip}` : '局域网成员',
              ip: data.targetPeer.ip || '',
              status: 'online',
              avatarColor: '#3B82F6',
              lastSeen: Date.now()
            }
          }
          if (!memberIds.includes(peerId)) memberIds.push(peerId)
        }

        if (sessionType === 'dm' && memberIds.length === 2) {
          const dmId = makeDmSessionId(memberIds[0], memberIds[1])
          if (!db.sessions[dmId]) {
            db.sessions[dmId] = {
              id: dmId,
              type: 'dm',
              name: '',
              memberIds,
              createdAt: Date.now(),
              updatedAt: Date.now()
            }
            db.messages[dmId] = []
            scheduleSave()
          }
          broadcastToUsers(memberIds, 'session:created', db.sessions[dmId])
          broadcastAll('contacts:update', getContactsList())
          return
        }

        const groupId = `group-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`
        const memberNames = memberIds
          .map((id) => db.users[id]?.name || id)
          .slice(0, 3)
          .join('、')
        const groupName = (data.name || '').trim() || `${memberNames}等(${memberIds.length}人)`
        const session = {
          id: groupId,
          type: 'group',
          name: groupName,
          memberIds,
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
        db.sessions[groupId] = session
        db.messages[groupId] = [
          {
            id: `sys-${Date.now()}`,
            sessionId: groupId,
            senderId: 'system',
            senderName: '系统',
            msgType: 'system',
            content: `${db.users[currentUserId]?.name || '成员'} 发起了群聊`,
            timestamp: Date.now()
          }
        ]
        scheduleSave()
        broadcastToUsers(memberIds, 'session:created', session)
        broadcastToUsers(memberIds, 'message:new', db.messages[groupId][0])
        return
      }

      if (type === 'session:add_members') {
        const { sessionId, memberIds: added = [] } = data
        const session = db.sessions[sessionId]
        if (!session) return

        const merged = Array.from(new Set([...session.memberIds, ...added]))
        if (session.type === 'dm') {
          const groupId = `group-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`
          const names = merged
            .map((id) => db.users[id]?.name || id)
            .slice(0, 3)
            .join('、')
          const newGroup = {
            id: groupId,
            type: 'group',
            name: `${names}等(${merged.length}人)`,
            memberIds: merged,
            createdAt: Date.now(),
            updatedAt: Date.now()
          }
          db.sessions[groupId] = newGroup
          db.messages[groupId] = [
            {
              id: `sys-${Date.now()}`,
              sessionId: groupId,
              senderId: 'system',
              senderName: '系统',
              msgType: 'system',
              content: `${db.users[currentUserId]?.name || '成员'} 邀请新成员加入了群聊`,
              timestamp: Date.now()
            }
          ]
          scheduleSave()
          broadcastToUsers(merged, 'session:created', newGroup)
          broadcastToUsers(merged, 'message:new', db.messages[groupId][0])
          return
        }

        session.memberIds = merged
        session.updatedAt = Date.now()
        const addedNames = added.map((id) => db.users[id]?.name || id).join('、')
        const sysMsg = {
          id: `sys-${Date.now()}`,
          sessionId,
          senderId: 'system',
          senderName: '系统',
          msgType: 'system',
          content: `${db.users[currentUserId]?.name || '成员'} 邀请 ${addedNames} 加入了群聊`,
          timestamp: Date.now()
        }
        db.messages[sessionId] = db.messages[sessionId] || []
        db.messages[sessionId].push(sysMsg)
        scheduleSave()
        broadcastToUsers(merged, 'session:updated', session)
        broadcastToUsers(merged, 'message:new', sysMsg)
        return
      }

      if (type === 'message:send') {
        const session = db.sessions[data.sessionId]
        if (!session) return
        const sender = db.users[currentUserId]
        const message = {
          id: data.id || `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          sessionId: data.sessionId,
          senderId: currentUserId,
          senderName: sender?.name || currentUserId,
          msgType: data.msgType || 'text',
          content: data.content || '',
          fileName: data.fileName || '',
          fileSize: data.fileSize || 0,
          mimeType: data.mimeType || '',
          fileUrl: data.fileUrl || '',
          mentions: data.mentions || [],
          timestamp: Date.now(),
          status: 'sent',
          recalled: false
        }
        db.messages[data.sessionId] = db.messages[data.sessionId] || []
        db.messages[data.sessionId].push(message)
        session.updatedAt = message.timestamp
        scheduleSave()

        broadcastToUsers(session.memberIds, 'message:new', message)
        return
      }

      if (type === 'message:recall') {
        const { sessionId, messageId } = data
        const list = db.messages[sessionId] || []
        const target = list.find((m) => m.id === messageId)
        if (!target || target.senderId !== currentUserId) return
        if (Date.now() - target.timestamp > 2 * 60 * 1000) {
          sendJson(ws, 'error', { message: '超过 2 分钟的消息无法撤回' })
          return
        }
        target.recalled = true
        target.recalledBy = db.users[currentUserId]?.name || '对方'
        scheduleSave()
        const session = db.sessions[sessionId]
        if (session) {
          broadcastToUsers(session.memberIds, 'message:recalled', {
            sessionId,
            messageId,
            recalledBy: target.recalledBy,
            senderId: currentUserId
          })
        }
        return
      }

      if (type === 'message:read') {
        const { sessionId } = data
        const session = db.sessions[sessionId]
        if (!session) return
        const list = db.messages[sessionId] || []
        let changed = false
        for (const m of list) {
          if (m.senderId !== currentUserId && m.status !== 'read') {
            m.status = 'read'
            changed = true
          }
        }
        if (changed) {
          scheduleSave()
          broadcastToUsers(session.memberIds, 'message:read_ack', { sessionId, readerId: currentUserId })
        }
      }
    })

    ws.on('close', () => {
      if (currentUserId && onlineSockets.has(currentUserId)) {
        const set = onlineSockets.get(currentUserId)
        set.delete(ws)
        if (set.size === 0) {
          onlineSockets.delete(currentUserId)
          if (db.users[currentUserId]) {
            db.users[currentUserId].lastSeen = Date.now()
            scheduleSave()
          }
        }
        broadcastAll('contacts:update', getContactsList())
      }
    })
  })

  return new Promise((resolve, reject) => {
    server.once('error', (err) => reject(err))
    server.listen(PORT, HOST, () => {
      const ips = getLocalIPv4List()
      resolve({
        port: PORT,
        host: HOST,
        dataDir: DATA_DIR,
        ips,
        getStatus: () => ({
          running: true,
          port: PORT,
          dataDir: DATA_DIR,
          ips: getLocalIPv4List(),
          onlineUsers: onlineSockets.size
        }),
        stop: () =>
          new Promise((resStop) => {
            if (saveTimer) {
              clearTimeout(saveTimer)
              saveTimer = null
            }
            flushSave()
            for (const sockets of onlineSockets.values()) {
              for (const ws of sockets) {
                try {
                  ws.close()
                } catch {
                  // ignore
                }
              }
            }
            wss.close(() => {
              server.close(() => resStop())
            })
          })
      })
    })
  })
}

if (require.main === module) {
  startImServer()
    .then((info) => {
      console.log('======================================================')
      console.log('  NVV Link 轻量级企业内网即时通讯服务端已启动')
      console.log(`  WebSocket 地址: ws://127.0.0.1:${info.port}`)
      for (const ip of info.ips) {
        console.log(`  局域网接入地址: ws://${ip}:${info.port}  (Web: http://${ip}:${info.port})`)
      }
      console.log(`  数据持久化目录: ${info.dataDir}`)
      console.log('======================================================')
    })
    .catch((err) => {
      console.error('服务端启动失败:', err)
      process.exit(1)
    })
}

module.exports = { startImServer, getLocalIPv4List }
