const dgram = require('dgram')
const net = require('net')
const os = require('os')
const fs = require('fs')
const path = require('path')
const iconv = require('iconv-lite')
const { isIpInSubnets, getNetworkInterfacesList, resolvePeerSaveTarget } = require('./lanP2p.cjs')
const { sanitizeFilename, resolveSafeChildPath, isDangerousFileExtension } = require('./pathSecurity.cjs')

const IPMSG_PORT = 2425
const IPMSG_VERSION = 1

// IPMsg Command Constants
const IPMSG_BR_ENTRY = 0x00000001
const IPMSG_BR_EXIT = 0x00000002
const IPMSG_ANSENTRY = 0x00000003
const IPMSG_BR_ABSENCE = 0x00000004
const IPMSG_SENDMSG = 0x00000020
const IPMSG_RECVMSG = 0x00000021
const IPMSG_GETFILEDATA = 0x00000060

// Option Flags
const IPMSG_SENDCHECKOPT = 0x00000100
const IPMSG_FILEATTACHOPT = 0x00200000
const IPMSG_UTF8OPT = 0x00800000

const gbkDecoder = new TextDecoder('gbk')

function decodeBufferSmart(buf, forceUtf8 = false) {
  if (forceUtf8) return buf.toString('utf8')
  const utf8Str = buf.toString('utf8')
  // If UTF-8 decoding produces replacement chars (U+FFFD), fallback to GBK
  if (utf8Str.includes('\uFFFD')) {
    try {
      return gbkDecoder.decode(buf)
    } catch {
      return utf8Str
    }
  }
  return utf8Str
}

function parseIpmsgPacket(rawBuf) {
  // First pass UTF-8 to inspect command flags
  const preliminary = rawBuf.toString('utf8')
  const preParts = preliminary.split(':')
  if (preParts.length < 5) return null

  const cmdNum = Number(preParts[4]) || 0
  const hasUtf8Flag = (cmdNum & IPMSG_UTF8OPT) !== 0
  const text = decodeBufferSmart(rawBuf, hasUtf8Flag)
  const parts = text.split(':')
  if (parts.length < 5) return null

  const version = parts[0]
  const packetNo = parts[1]
  const senderName = parts[2] || '飞鸽用户'
  const hostName = parts[3] || 'LAN'
  const command = Number(parts[4]) || 0
  const rawExtra = parts.slice(5).join(':')

  // Split text message and optional \0-separated file attachment list
  const nullIdx = rawExtra.indexOf('\0')
  const body = nullIdx === -1 ? rawExtra : rawExtra.slice(0, nullIdx)
  const attachRaw = nullIdx === -1 ? '' : rawExtra.slice(nullIdx + 1)

  const attachments = []
  if ((command & IPMSG_FILEATTACHOPT) !== 0 && attachRaw) {
    // Format: fileID:filename:sizeHex:mtimeHex:attrHex:\x07...
    const items = attachRaw.split('\x07').filter(Boolean)
    for (const item of items) {
      const f = item.split(':')
      if (f.length >= 3) {
        attachments.push({
          fileId: parseInt(f[0], 10) || 0,
          fileName: f[1] || 'attachment.bin',
          fileSize: parseInt(f[2], 16) || 0
        })
      }
    }
  }

  const mode = command & 0x000000ff
  const groupName = attachRaw ? attachRaw.split('\0')[0].trim() : ''
  // In IPMsg / FeiQ (BR_ENTRY / ANSENTRY / BR_ABSENCE), parts[2] is OS login name (e.g. Administrator),
  // while the user's custom nickname is carried in Extra before the first \0 (body).
  const isPresencePkt = mode === IPMSG_BR_ENTRY || mode === IPMSG_ANSENTRY || mode === IPMSG_BR_ABSENCE
  const bodyNick = String(body || '').replace(/[\r\n\0]+/g, ' ').trim()
  const nickName = isPresencePkt ? (bodyNick || senderName) : senderName

  return {
    version,
    packetNo,
    senderName,
    nickName,
    hostName,
    command,
    mode,
    supportsUtf8: hasUtf8Flag,
    groupName,
    body,
    attachments
  }
}

function buildIpmsgPacket({
  packetNo,
  senderName,
  hostName,
  command,
  extra = '',
  useUtf8 = false,
  appendNull = true
}) {
  const cleanName = String(senderName || '内网Link').replace(/:/g, '_')
  const cleanHost = String(hostName || os.hostname()).replace(/:/g, '_')
  const raw = `${IPMSG_VERSION}:${packetNo}:${cleanName}:${cleanHost}:${command}:${extra}${appendNull ? '\0' : ''}`
  if (useUtf8) {
    return Buffer.from(raw, 'utf8')
  }
  return iconv.encode(raw, 'gbk')
}

class IpmsgCompatEngine {
  constructor() {
    this.udpSocket = null
    this.tcpServer = null
    this.broadcastTimer = null
    this.pruneTimer = null
    this.running = false
    this.lastError = ''
    this.peers = new Map() // ip -> peer
    this.outgoingFiles = new Map() // `${packetNo}:${fileId}` -> { fileName, buffer }
    this.packetSeq = Math.floor(Date.now() / 1000)
    this.config = {
      enabled: true,
      port: IPMSG_PORT,
      whitelistSubnets: ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'],
      autoAcceptFiles: true,
      autoAcceptMaxMB: 50,
      blockDangerousAutoAccept: true,
      autoSaveDir: ''
    }
    this.selfUser = {
      id: 'local',
      name: '内网Link用户'
    }
    this.onPeersChange = () => {}
    this.onIncomingMessage = () => {}
    this.onNvvPeerHint = () => {}
  }

  getPort() {
    const p = Number(this.config.port)
    return p >= 1 && p <= 65535 ? p : IPMSG_PORT
  }

  nextPacketNo() {
    this.packetSeq += 1
    return String(this.packetSeq)
  }

  async start({ config, selfUser, onPeersChange, onIncomingMessage, onNvvPeerHint }) {
    await this.stop()
    if (config) this.config = { ...this.config, ...config }
    if (selfUser) this.selfUser = { ...this.selfUser, ...selfUser }
    if (onPeersChange) this.onPeersChange = onPeersChange
    if (onIncomingMessage) this.onIncomingMessage = onIncomingMessage
    if (onNvvPeerHint) this.onNvvPeerHint = onNvvPeerHint

    if (!this.config.enabled) return { running: false }

    const port = this.getPort()
    try {
      this.lastError = ''
      await this._startUdp()
      await this._startTcp()
      this.running = true
      this._broadcastEntry()
      this.sweepLocalSubnets()
      this.broadcastTimer = setInterval(() => this._broadcastEntry(), 8000)
      this.pruneTimer = setInterval(() => this._prunePeers(), 6000)
      return { running: true, port }
    } catch (err) {
      this.lastError = err.message || String(err)
      console.warn(`[IPMsg-${port}] Port ${port} unavailable:`, err.message)
      await this.stop()
      return { running: false, error: err.message }
    }
  }

  updateConfig(nextConfig) {
    const prevEnabled = this.config.enabled
    const prevPort = this.getPort()
    this.config = { ...this.config, ...nextConfig }
    const nextPort = this.getPort()
    if (this.config.enabled && (!prevEnabled || nextPort !== prevPort)) {
      return this.start({ config: this.config, selfUser: this.selfUser })
    }
    if (!this.config.enabled && prevEnabled) {
      return this.stop().then(() => ({ running: false }))
    }
    if (this.running) {
      this._prunePeers()
      this._broadcastEntry()
      this.sweepLocalSubnets()
    }
    return Promise.resolve({ running: this.running, port: nextPort })
  }

  updateSelfUser(user) {
    this.selfUser = { ...this.selfUser, ...user }
    if (this.running) {
      this._broadcastEntry()
    }
  }

  _startUdp() {
    return new Promise((resolve, reject) => {
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true })
      sock.once('error', (err) => reject(err))

      sock.on('message', (rawBuf, rinfo) => {
        const peerIp = rinfo.address.replace(/^::ffff:/, '')
        const localIps = new Set(getNetworkInterfacesList().map((n) => n.address))
        if (localIps.has(peerIp)) return
        if (!isIpInSubnets(peerIp, this.config.whitelistSubnets)) return

        const pkt = parseIpmsgPacket(rawBuf)
        if (!pkt) return

        this._handlePacket(pkt, peerIp)
      })

      sock.bind(this.getPort(), () => {
        try {
          sock.setBroadcast(true)
        } catch {
          // ignore
        }
        this.udpSocket = sock
        resolve()
      })
    })
  }

  _startTcp() {
    return new Promise((resolve) => {
      const srv = net.createServer((socket) => {
        socket.on('data', (chunk) => {
          const pkt = parseIpmsgPacket(chunk)
          if (!pkt || pkt.mode !== IPMSG_GETFILEDATA) return
          const [pktNoHex, fileIdHex] = pkt.body.split(':')
          const key = `${parseInt(pktNoHex, 16)}:${parseInt(fileIdHex, 16)}`
          const entry = this.outgoingFiles.get(key)
          if (entry && entry.filePath && fs.existsSync(entry.filePath)) {
            const rs = fs.createReadStream(entry.filePath)
            rs.on('error', () => socket.end())
            rs.pipe(socket)
          } else if (entry && entry.buffer) {
            socket.end(entry.buffer)
          } else {
            socket.end()
          }
        })
      })
      srv.on('error', () => {
        // TCP 2425 optional fallback
        resolve()
      })
      srv.listen(this.getPort(), () => {
        this.tcpServer = srv
        resolve()
      })
    })
  }

  _broadcastEntry() {
    if (!this.udpSocket) return
    // Broadcast standard GBK BR_ENTRY without IPMSG_UTF8OPT so legacy FeiQ/IPMsg/NeiWangTong register us
    const buf = buildIpmsgPacket({
      packetNo: this.nextPacketNo(),
      senderName: this.selfUser.name,
      hostName: os.hostname(),
      command: IPMSG_BR_ENTRY,
      extra: `${this.selfUser.name}\0内网Link`,
      useUtf8: false
    })
    const nics = getNetworkInterfacesList()
    const targets = new Set(['255.255.255.255', ...nics.map((n) => n.broadcast).filter(Boolean)])
    for (const target of targets) {
      try {
        this.udpSocket.send(buf, 0, buf.length, this.getPort(), target)
      } catch {
        // ignore
      }
    }
  }

  // Unicast /24 sweep fallback for corporate networks (e.g. 172.16.x.x) where UDP broadcast is filtered
  sweepLocalSubnets() {
    if (!this.udpSocket || !this.running) return
    const buf = buildIpmsgPacket({
      packetNo: this.nextPacketNo(),
      senderName: this.selfUser.name,
      hostName: os.hostname(),
      command: IPMSG_BR_ENTRY,
      extra: `${this.selfUser.name}\0内网Link`,
      useUtf8: false
    })
    const nics = getNetworkInterfacesList()
    const prefixes = new Set()
    for (const nic of nics) {
      if (!isIpInSubnets(nic.address, this.config.whitelistSubnets)) continue
      const parts = nic.address.split('.')
      if (parts.length === 4) prefixes.add(`${parts[0]}.${parts[1]}.${parts[2]}`)
    }
    for (const cidr of this.config.whitelistSubnets || []) {
      const [netStr, prefixStr] = String(cidr).trim().split('/')
      const prefix = prefixStr !== undefined ? Number(prefixStr) : 24
      if (prefix >= 21 && prefix <= 32) {
        const parts = netStr.split('.')
        if (parts.length === 4) {
          if (prefix >= 24) {
            prefixes.add(`${parts[0]}.${parts[1]}.${parts[2]}`)
          } else {
            const count = Math.pow(2, 24 - prefix)
            const baseThird = Number(parts[2]) & (~(count - 1) & 255)
            for (let k = 0; k < count; k++) {
              prefixes.add(`${parts[0]}.${parts[1]}.${baseThird + k}`)
            }
          }
        }
      }
    }
    const port = this.getPort()
    for (const prefix of prefixes) {
      for (let i = 1; i <= 254; i++) {
        const ip = `${prefix}.${i}`
        if (nics.some((n) => n.address === ip)) continue
        try {
          this.udpSocket.send(buf, 0, buf.length, port, ip)
        } catch {
          // ignore
        }
      }
    }
  }

  _sendUdp(ip, buf) {
    if (!this.udpSocket) return
    const port = this.getPort()
    try {
      this.udpSocket.send(buf, 0, buf.length, port, ip, (err) => {
        if (err) {
          console.warn(`[IPMsg-${port}] UDP send to ${ip}:${port} failed:`, err.message)
        }
      })
    } catch (err) {
      console.warn(`[IPMsg-${port}] UDP send exception to ${ip}:`, err.message)
    }
  }

  _handlePacket(pkt, peerIp) {
    const peerId = `ipmsg-${peerIp}`

    if (pkt.mode === IPMSG_BR_ENTRY || pkt.mode === IPMSG_ANSENTRY || pkt.mode === IPMSG_BR_ABSENCE) {
      // Ignore other NVV-Link clients on 2425 as IPMsg contacts, but hint LAN P2P to probe their IP & subnet
      const isNvv = pkt.groupName === '内网Link' || pkt.groupName === '内网Elink'
      try {
        this.onNvvPeerHint(peerIp, { ...pkt, isNvv })
      } catch {
        // ignore
      }
      if (isNvv) return

      const displayNick = pkt.nickName || pkt.senderName
      const groupLabel =
        pkt.groupName && pkt.groupName !== '内网Link' && pkt.groupName !== '内网Elink'
          ? `${pkt.groupName} · `
          : ''

      const peer = {
        id: peerId,
        name: displayNick,
        empId: '2425',
        dept: `${groupLabel}${pkt.hostName} [飞鸽/内网通]`,
        ip: peerIp,
        port: this.getPort(),
        protocol: 'ipmsg',
        supportsUtf8: Boolean(pkt.supportsUtf8),
        status: 'online',
        avatarColor: '#0EA5E9',
        online: true,
        lastSeen: Date.now()
      }
      this.peers.set(peerId, peer)
      this.onPeersChange(this.getPeersList())

      if (pkt.mode === IPMSG_BR_ENTRY) {
        const useUtf8 = Boolean(pkt.supportsUtf8)
        const reply = buildIpmsgPacket({
          packetNo: this.nextPacketNo(),
          senderName: this.selfUser.name,
          hostName: os.hostname(),
          command: IPMSG_ANSENTRY | (useUtf8 ? IPMSG_UTF8OPT : 0),
          extra: `${this.selfUser.name}\0内网Link`,
          useUtf8
        })
        this._sendUdp(peerIp, reply)
      }
      return
    }

    if (pkt.mode === IPMSG_BR_EXIT) {
      if (this.peers.delete(peerId)) {
        this.onPeersChange(this.getPeersList())
      }
      return
    }

    if (pkt.mode === IPMSG_SENDMSG) {
      // Send receipt ack if requested
      if ((pkt.command & IPMSG_SENDCHECKOPT) !== 0) {
        const ack = buildIpmsgPacket({
          packetNo: this.nextPacketNo(),
          senderName: this.selfUser.name,
          hostName: os.hostname(),
          command: IPMSG_RECVMSG | IPMSG_UTF8OPT,
          extra: pkt.packetNo
        })
        this._sendUdp(peerIp, ack)
      }

      // Ensure peer exists in contacts and prefer known nickname from BR_ENTRY/ANSENTRY
      const existingPeer = this.peers.get(peerId)
      const resolvedName = existingPeer?.name || pkt.senderName
      if (!existingPeer) {
        this.peers.set(peerId, {
          id: peerId,
          name: resolvedName,
          empId: '2425',
          dept: `${pkt.hostName} [飞鸽/内网通]`,
          ip: peerIp,
          port: this.getPort(),
          protocol: 'ipmsg',
          status: 'online',
          avatarColor: '#0EA5E9',
          online: true,
          lastSeen: Date.now()
        })
        this.onPeersChange(this.getPeersList())
      }

      const sessionId = `dm-${[this.selfUser.id, peerId].sort().join('__')}`
      if (pkt.body && pkt.body.trim()) {
        this.onIncomingMessage({
          id: `ipmsg-msg-${pkt.packetNo}-${Date.now()}`,
          sessionId,
          senderId: peerId,
          senderName: resolvedName,
          msgType: 'text',
          content: pkt.body,
          timestamp: Date.now(),
          status: 'sent',
          recalled: false,
          sessionMeta: {
            id: sessionId,
            type: 'dm',
            name: resolvedName,
            memberIds: [this.selfUser.id, peerId],
            updatedAt: Date.now()
          }
        })
      }

      // Fetch any attached files over TCP 2425 (respecting autoAcceptFiles, size limit, and security policy)
      const maxMB = Math.max(1, Math.min(2048, Number(this.config.autoAcceptMaxMB) || 50))
      const maxAutoBytes = maxMB * 1024 * 1024
      for (const att of pkt.attachments) {
        const ext = path.extname(att.fileName || '').toLowerCase()
        const isImage = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'].includes(ext)
        const blockedByExt =
          this.config.blockDangerousAutoAccept !== false &&
          isDangerousFileExtension(att.fileName)
        const shouldAutoAccept =
          isImage
            ? att.fileSize <= maxAutoBytes
            : Boolean(this.config.autoAcceptFiles && this.config.autoSaveDir) &&
              att.fileSize <= maxAutoBytes &&
              !blockedByExt
        if (shouldAutoAccept) {
          this._downloadIpmsgFile(peerIp, pkt.packetNo, att, peerId, resolvedName, sessionId, { maxAutoBytes })
        } else {
          const skipReason = !this.config.autoAcceptFiles
            ? 'auto_accept_disabled'
            : blockedByExt
              ? 'dangerous_ext'
              : 'exceeds_max_size'
          this.onIncomingMessage({
            id: `ipmsg-file-${packetNo}-${att.fileId}`,
            sessionId,
            senderId: peerId,
            senderName: resolvedName,
            senderIp: peerIp,
            msgType: 'file',
            content: '',
            fileName: att.fileName,
            fileSize: att.fileSize,
            savedLocalPath: '',
            pendingDownload: true,
            skipReason,
            ipmsgOffer: {
              peerIp,
              packetNo,
              fileId: att.fileId,
              fileName: att.fileName,
              fileSize: att.fileSize,
              senderName: resolvedName
            },
            timestamp: Date.now(),
            status: 'sent',
            recalled: false,
            sessionMeta: {
              id: sessionId,
              type: 'dm',
              name: resolvedName,
              memberIds: [this.selfUser.id, peerId],
              updatedAt: Date.now()
            }
          })
        }
      }
    }
  }

  _downloadIpmsgFile(peerIp, packetNo, att, peerId, senderName, sessionId, opts = {}) {
    const client = new net.Socket()
    const ext = path.extname(att.fileName || '').toLowerCase()
    const imageMimeMap = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.bmp': 'image/bmp'
    }
    const isImage = Boolean(imageMimeMap[ext])
    const baseSaveDir = this.config.autoSaveDir || path.join(os.tmpdir(), 'NVV-Link')
    const safeFileName = sanitizeFilename(att.fileName, `file-${Date.now()}.bin`)
    const streamToDisk = !isImage || att.fileSize > 10 * 1024 * 1024
    let savedLocalPath = ''
    let writeStream = null
    const chunks = []

    if (streamToDisk) {
      savedLocalPath = resolvePeerSaveTarget(baseSaveDir, senderName, peerIp, safeFileName)
      fs.mkdirSync(path.dirname(savedLocalPath), { recursive: true })
      writeStream = fs.createWriteStream(savedLocalPath)
    }

    const expectedSize = Math.max(0, Number(att.fileSize) || 0)
    let socketClosed = false
    const closeSocket = () => {
      if (socketClosed) return
      socketClosed = true
      try { client.end() } catch {}
      try { client.destroy() } catch {}
    }

    client.setTimeout(30000)

    client.connect(this.getPort(), peerIp, () => {
      const pktNoHex = Number(packetNo).toString(16)
      const fileIdHex = Number(att.fileId).toString(16)
      const req = buildIpmsgPacket({
        packetNo: this.nextPacketNo(),
        senderName: this.selfUser.name,
        hostName: os.hostname(),
        command: IPMSG_GETFILEDATA | IPMSG_UTF8OPT,
        extra: `${pktNoHex}:${fileIdHex}:0:`
      })
      client.write(req)
    })

    if (writeStream) {
      let receivedBytes = 0
      let completed = false
      let finalized = false
      const finalizeDiskFile = () => {
        if (finalized) return
        finalized = true
        if (!receivedBytes) return
        this.onIncomingMessage({
          id: `ipmsg-file-${packetNo}-${att.fileId}`,
          sessionId,
          senderId: peerId,
          senderName,
          msgType: 'file',
          content: '',
          fileName: att.fileName,
          fileSize: receivedBytes,
          savedLocalPath,
          timestamp: Date.now(),
          status: 'sent',
          recalled: false,
          sessionMeta: {
            id: sessionId,
            type: 'dm',
            name: senderName,
            memberIds: [this.selfUser.id, peerId],
            updatedAt: Date.now()
          }
        })
      }
      const finishStream = () => {
        if (completed) return
        completed = true
        closeSocket()
        writeStream.end()
      }

      client.on('data', (d) => {
        if (completed || !d?.length) return
        let chunk = d
        if (opts.maxAutoBytes && receivedBytes + chunk.length > opts.maxAutoBytes) {
          finishStream()
          try {
            if (savedLocalPath && fs.existsSync(savedLocalPath)) fs.unlinkSync(savedLocalPath)
          } catch {}
          return
        }
        if (expectedSize > 0) {
          const remaining = expectedSize - receivedBytes
          if (remaining <= 0) {
            finishStream()
            return
          }
          if (chunk.length > remaining) {
            chunk = chunk.subarray(0, remaining)
          }
        }
        receivedBytes += chunk.length
        const ok = writeStream.write(chunk)
        if (expectedSize > 0 && receivedBytes >= expectedSize) {
          finishStream()
        } else if (!ok) {
          client.pause()
        }
      })
      writeStream.on('drain', () => {
        if (!completed) client.resume()
      })
      client.on('end', finishStream)
      client.on('close', finishStream)
      client.on('timeout', finishStream)
      client.on('error', finishStream)
      writeStream.on('finish', finalizeDiskFile)
    } else {
      let receivedBytes = 0
      let completed = false
      const finalizeInMemory = () => {
        if (completed) return
        completed = true
        closeSocket()
        const buf = Buffer.concat(chunks)
        if (!buf.length) return
      if (this.config.autoAcceptFiles && this.config.autoSaveDir && !(opts.maxAutoBytes && buf.length > opts.maxAutoBytes)) {
        savedLocalPath = resolvePeerSaveTarget(baseSaveDir, senderName, peerIp, safeFileName)
        fs.mkdirSync(path.dirname(savedLocalPath), { recursive: true })
        fs.writeFileSync(savedLocalPath, buf)
      }
        const mime = imageMimeMap[ext] || 'application/octet-stream'
        const dataUrl = `data:${mime};base64,${buf.toString('base64')}`
        this.onIncomingMessage({
          id: `ipmsg-file-${packetNo}-${att.fileId}`,
          sessionId,
          senderId: peerId,
          senderName,
          msgType: isImage ? 'image' : 'file',
          content: dataUrl,
          fileName: att.fileName,
          fileSize: buf.length,
          savedLocalPath,
          timestamp: Date.now(),
          status: 'sent',
          recalled: false,
          sessionMeta: {
            id: sessionId,
            type: 'dm',
            name: senderName,
            memberIds: [this.selfUser.id, peerId],
            updatedAt: Date.now()
          }
        })
      }

      client.on('data', (d) => {
        if (completed || !d?.length) return
        let chunk = d
        if (opts.maxAutoBytes && receivedBytes + chunk.length > opts.maxAutoBytes) {
          finishStream()
          try {
            if (savedLocalPath && fs.existsSync(savedLocalPath)) fs.unlinkSync(savedLocalPath)
          } catch {}
          return
        }
        if (expectedSize > 0) {
          const remaining = expectedSize - receivedBytes
          if (remaining <= 0) {
            finalizeInMemory()
            return
          }
          if (chunk.length > remaining) {
            chunk = chunk.subarray(0, remaining)
          }
        }
        receivedBytes += chunk.length
        chunks.push(chunk)
        if (expectedSize > 0 && receivedBytes >= expectedSize) {
          finalizeInMemory()
        }
      })
      client.on('end', finalizeInMemory)
      client.on('close', finalizeInMemory)
      client.on('timeout', finalizeInMemory)
      client.on('error', finalizeInMemory)
    }
  }

  sendMessageToPeer(peerIp, msg) {
    if (!this.udpSocket || !peerIp) {
      console.warn('[IPMsg-2425] Cannot send message, udpSocket not ready or missing peerIp:', peerIp)
      return false
    }
    const packetNo = this.nextPacketNo()
    const peer = this.peers.get(`ipmsg-${peerIp}`)
    const useUtf8 = Boolean(peer?.supportsUtf8)
    const utf8Opt = useUtf8 ? IPMSG_UTF8OPT : 0

    if (msg.msgType === 'file' || msg.msgType === 'image') {
      const fileId = 1
      const fallbackName = msg.msgType === 'image' ? `image-${Date.now()}.png` : 'file.bin'
      const sendFileName = msg.fileName || fallbackName

      if (msg.filePath && fs.existsSync(msg.filePath)) {
        const stat = fs.statSync(msg.filePath)
        this.outgoingFiles.set(`${packetNo}:${fileId}`, {
          fileName: sendFileName,
          filePath: msg.filePath,
          createdAt: Date.now()
        })
        const sizeHex = stat.size.toString(16)
        const mtimeHex = Math.floor(Date.now() / 1000).toString(16)
        const attachHeader = `${fileId}:${sendFileName}:${sizeHex}:${mtimeHex}:1:\x07`
        const pkt = buildIpmsgPacket({
          packetNo,
          senderName: this.selfUser.name,
          hostName: os.hostname(),
          command: IPMSG_SENDMSG | IPMSG_FILEATTACHOPT | IPMSG_SENDCHECKOPT | utf8Opt,
          extra: `\0${attachHeader}`,
          useUtf8
        })
        console.log(`[IPMsg-${this.getPort()}] Sending streamed ${msg.msgType} "${sendFileName}" (${stat.size}B) to ${peerIp}`)
        this._sendUdp(peerIp, pkt)
        return true
      }

      if (typeof msg.content === 'string') {
        const match = msg.content.match(/^data:([^;]+);base64,(.+)$/)
        if (match) {
          const buffer = Buffer.from(match[2], 'base64')
          this.outgoingFiles.set(`${packetNo}:${fileId}`, {
            fileName: sendFileName,
            buffer,
            createdAt: Date.now()
          })
          const sizeHex = buffer.length.toString(16)
          const mtimeHex = Math.floor(Date.now() / 1000).toString(16)
          const attachHeader = `${fileId}:${sendFileName}:${sizeHex}:${mtimeHex}:1:\x07`
          const pkt = buildIpmsgPacket({
            packetNo,
            senderName: this.selfUser.name,
            hostName: os.hostname(),
            command: IPMSG_SENDMSG | IPMSG_FILEATTACHOPT | IPMSG_SENDCHECKOPT | utf8Opt,
            extra: `\0${attachHeader}`,
            useUtf8
          })
          console.log(`[IPMsg-${this.getPort()}] Sending ${msg.msgType} "${sendFileName}" to ${peerIp} (utf8=${useUtf8})`)
          this._sendUdp(peerIp, pkt)
          return true
        }
      }
    }

    let text = msg.msgType === 'shake' ? '[窗口抖动] 对方抖了抖你的窗口' : msg.content || ''
    if (msg.quote && msg.quote.senderName) {
      const qPreview =
        msg.quote.msgType === 'image'
          ? '[图片]'
          : msg.quote.msgType === 'file'
            ? `[文件] ${msg.quote.fileName || ''}`
            : String(msg.quote.content || '').slice(0, 60)
      text = `「引用 ${msg.quote.senderName}: ${qPreview}」\n${text}`
    }
    const pkt = buildIpmsgPacket({
      packetNo,
      senderName: this.selfUser.name,
      hostName: os.hostname(),
      command: IPMSG_SENDMSG | IPMSG_SENDCHECKOPT | utf8Opt,
      extra: text,
      useUtf8
    })
    console.log(`[IPMsg-2425] Sending text to ${peerIp}:2425 (utf8=${useUtf8}, bytes=${pkt.length})`)
    this._sendUdp(peerIp, pkt)
    return true
  }

  _prunePeers() {
    const now = Date.now()
    let changed = false
    for (const [id, peer] of this.peers.entries()) {
      if (!isIpInSubnets(peer.ip, this.config.whitelistSubnets) || now - peer.lastSeen > 25000) {
        this.peers.delete(id)
        changed = true
      }
    }
    if (changed) {
      this.onPeersChange(this.getPeersList())
    }
    // Prune expired outgoing file buffers (> 30 min) or excess entries (> 50)
    for (const [key, entry] of this.outgoingFiles.entries()) {
      if (entry?.createdAt && now - entry.createdAt > 30 * 60 * 1000) {
        this.outgoingFiles.delete(key)
      }
    }
    while (this.outgoingFiles.size > 50) {
      const oldestKey = this.outgoingFiles.keys().next().value
      if (!oldestKey) break
      this.outgoingFiles.delete(oldestKey)
    }
  }

  downloadOfferedFile(offer = {}) {
    return new Promise((resolve) => {
      const { peerIp, packetNo, fileId, fileName, fileSize, senderName } = offer
      if (!peerIp || !packetNo || fileId === undefined || fileId === null) {
        resolve({ ok: false, error: '缺少飞鸽文件下载参数' })
        return
      }
      if (!isIpInSubnets(peerIp, this.config.whitelistSubnets)) {
        resolve({ ok: false, error: '发送方 IP 不在白名单网段内，已拒绝下载' })
        return
      }
      const baseSaveDir = this.config.autoSaveDir || path.join(os.tmpdir(), 'NVV-Link')
      const safeFileName = sanitizeFilename(fileName, `file-${Date.now()}.bin`)
      let targetPath = ''
      try {
        targetPath = resolvePeerSaveTarget(baseSaveDir, senderName || peerIp, peerIp, safeFileName)
      } catch {
        resolve({ ok: false, error: '非法的目标文件路径' })
        return
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true })
      const writeStream = fs.createWriteStream(targetPath)
      const client = new net.Socket()
      const expectedSize = Math.max(0, Number(fileSize) || 0)
      let receivedBytes = 0
      let settled = false

      const done = (resObj) => {
        if (settled) return
        settled = true
        try { client.destroy() } catch {}
        resolve(resObj)
      }

      client.setTimeout(30000)
      client.connect(this.getPort(), peerIp, () => {
        const pktNoHex = Number(packetNo).toString(16)
        const fileIdHex = Number(fileId).toString(16)
        const req = buildIpmsgPacket({
          packetNo: this.nextPacketNo(),
          senderName: this.selfUser.name,
          hostName: os.hostname(),
          command: IPMSG_GETFILEDATA | IPMSG_UTF8OPT,
          extra: `${pktNoHex}:${fileIdHex}:0:`
        })
        client.write(req)
      })
      client.on('data', (d) => {
        if (settled || !d?.length) return
        let chunk = d
        if (expectedSize > 0) {
          const remaining = expectedSize - receivedBytes
          if (remaining <= 0) {
            writeStream.end()
            return
          }
          if (chunk.length > remaining) chunk = chunk.subarray(0, remaining)
        }
        receivedBytes += chunk.length
        const ok = writeStream.write(chunk)
        if (expectedSize > 0 && receivedBytes >= expectedSize) {
          writeStream.end()
        } else if (!ok) {
          client.pause()
        }
      })
      writeStream.on('drain', () => {
        if (!settled) client.resume()
      })
      writeStream.on('finish', () => {
        if (receivedBytes > 0) {
          done({ ok: true, localPath: targetPath })
        } else {
          try { if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath) } catch {}
          done({ ok: false, error: '未收到文件数据，可能发送方已取消或离线' })
        }
      })
      writeStream.on('error', (err) => done({ ok: false, error: err.message }))
      client.on('end', () => writeStream.end())
      client.on('timeout', () => done({ ok: false, error: '连接飞鸽发送方超时' }))
      client.on('error', (err) => done({ ok: false, error: `连接发送方失败：${err.message}` }))
    })
  }

  getStatus() {
    return {
      running: this.running,
      port: this.getPort(),
      lastError: this.lastError,
      peerCount: this.peers.size
    }
  }

  getPeersList() {
    return Array.from(this.peers.values())
  }

  async stop() {
    if (this.broadcastTimer) {
      clearInterval(this.broadcastTimer)
      this.broadcastTimer = null
    }
    if (this.pruneTimer) {
      clearInterval(this.pruneTimer)
      this.pruneTimer = null
    }
    if (this.udpSocket && this.running) {
      const exitPkt = buildIpmsgPacket({
        packetNo: this.nextPacketNo(),
        senderName: this.selfUser.name,
        hostName: os.hostname(),
        command: IPMSG_BR_EXIT,
        extra: this.selfUser.name,
        useUtf8: false
      })
      const targets = new Set(['255.255.255.255'])
      const nics = getNetworkInterfacesList()
      for (const n of nics) {
        if (n.broadcast) targets.add(n.broadcast)
      }
      for (const p of this.peers.values()) {
        if (p.ip) targets.add(p.ip)
      }
      for (const t of targets) {
        this._sendUdp(t, exitPkt)
      }
      await new Promise((r) => setTimeout(r, 80))
    }
    this.running = false
    this.peers.clear()
    if (this.udpSocket) {
      try {
        this.udpSocket.close()
      } catch {
        // ignore
      }
      this.udpSocket = null
    }
    if (this.tcpServer) {
      await new Promise((res) => this.tcpServer.close(() => res()))
      this.tcpServer = null
    }
  }
}

module.exports = {
  IpmsgCompatEngine,
  parseIpmsgPacket,
  buildIpmsgPacket,
  IPMSG_PORT
}
