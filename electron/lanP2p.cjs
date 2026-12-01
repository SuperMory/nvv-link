const dgram = require('dgram')
const http = require('http')
const os = require('os')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const DISCOVERY_PORT = 41234

function ipToInt(ip) {
  const parts = String(ip).trim().split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
}

function isIpInCidr(ip, cidr) {
  const ipInt = ipToInt(ip)
  if (ipInt === null) return false
  const [netStr, prefixStr] = String(cidr).trim().split('/')
  const netInt = ipToInt(netStr)
  if (netInt === null) return false
  const prefix = prefixStr !== undefined ? Number(prefixStr) : 24
  if (Number.isNaN(prefix) || prefix < 0 || prefix > 32) return false
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0
  return (ipInt & mask) === (netInt & mask)
}

function isIpInSubnets(ip, subnets = []) {
  if (!Array.isArray(subnets) || subnets.length === 0) return true
  if (ip === '127.0.0.1') return true
  return subnets.some((cidr) => isIpInCidr(ip, cidr))
}

function getNetworkInterfacesList() {
  const ifaces = os.networkInterfaces()
  const result = []
  for (const [name, addrs] of Object.entries(ifaces)) {
    for (const addr of addrs || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        const ipInt = ipToInt(addr.address)
        const maskInt = ipToInt(addr.netmask)
        let broadcast = '255.255.255.255'
        if (ipInt !== null && maskInt !== null) {
          const bcastInt = (ipInt | (~maskInt >>> 0)) >>> 0
          broadcast = [
            (bcastInt >>> 24) & 255,
            (bcastInt >>> 16) & 255,
            (bcastInt >>> 8) & 255,
            bcastInt & 255
          ].join('.')
        }
        result.push({
          name,
          address: addr.address,
          netmask: addr.netmask,
          broadcast
        })
      }
    }
  }
  return result
}

function computeBroadcastTargets(subnets, nics) {
  const targets = new Set(['255.255.255.255'])
  for (const nic of nics) {
    if (nic.broadcast) targets.add(nic.broadcast)
  }
  for (const cidr of subnets || []) {
    const [netStr, prefixStr] = String(cidr).trim().split('/')
    const netInt = ipToInt(netStr)
    const prefix = prefixStr !== undefined ? Number(prefixStr) : 24
    if (netInt !== null && !Number.isNaN(prefix) && prefix >= 16 && prefix <= 32) {
      const mask = (~0 << (32 - prefix)) >>> 0
      const bcastInt = (netInt | (~mask >>> 0)) >>> 0
      targets.add(
        [
          (bcastInt >>> 24) & 255,
          (bcastInt >>> 16) & 255,
          (bcastInt >>> 8) & 255,
          bcastInt & 255
        ].join('.')
      )
    }
  }
  return Array.from(targets)
}

class LanP2pEngine {
  constructor() {
    this.httpServer = null
    this.udpSocket = null
    this.broadcastTimer = null
    this.pruneTimer = null
    this.peers = new Map() // peerId -> peerInfo
    this.config = {
      bindInterface: '0.0.0.0',
      port: 3001,
      whitelistSubnets: ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'],
      autoAcceptFiles: true,
      autoSaveDir: ''
    }
    const osName = os.userInfo().username || ''
    const safeDefaultName =
      !osName || ['admin', 'administrator', 'root'].includes(osName.toLowerCase()) ? os.hostname() || '内网同事' : osName
    this.selfUser = {
      id: `u-${os.hostname()}-${crypto.randomBytes(2).toString('hex')}`,
      name: safeDefaultName,
      empId: '',
      dept: os.hostname(),
      bio: '',
      status: 'online',
      avatarColor: '#2F7CF6',
      appVersion: (() => {
        try {
          return require('../package.json').version || ''
        } catch {
          return ''
        }
      })()
    }
    this.onPeersChange = () => {}
    this.onIncomingEvent = () => {}
  }

  getActiveLocalIp() {
    if (this.config.bindInterface && this.config.bindInterface !== '0.0.0.0') {
      return this.config.bindInterface
    }
    const nics = getNetworkInterfacesList()
    const matched = nics.find((n) => isIpInSubnets(n.address, this.config.whitelistSubnets))
    return matched?.address || nics[0]?.address || '127.0.0.1'
  }

  async start({ config, selfUser, onPeersChange, onIncomingEvent }) {
    await this.stop()
    if (config) this.config = { ...this.config, ...config }
    if (selfUser) this.selfUser = { ...this.selfUser, ...selfUser }
    if (onPeersChange) this.onPeersChange = onPeersChange
    if (onIncomingEvent) this.onIncomingEvent = onIncomingEvent

    if (this.config.autoSaveDir) {
      fs.mkdirSync(this.config.autoSaveDir, { recursive: true })
    }

    await this._startHttpListener()
    await this._startUdpDiscovery()
    return this.getStatus()
  }

  updateSelfUser(user) {
    this.selfUser = { ...this.selfUser, ...user }
    this._broadcastPresence()
  }

  updateConfig(nextConfig) {
    const needRestart =
      (nextConfig.bindInterface && nextConfig.bindInterface !== this.config.bindInterface) ||
      (nextConfig.port && Number(nextConfig.port) !== Number(this.config.port))
    this.config = { ...this.config, ...nextConfig }
    if (this.config.autoSaveDir) {
      fs.mkdirSync(this.config.autoSaveDir, { recursive: true })
    }
    if (needRestart) {
      return this.start({ config: this.config, selfUser: this.selfUser })
    }
    this._prunePeers()
    return Promise.resolve(this.getStatus())
  }

  _startHttpListener() {
    const basePort = Number(this.config.port || 3001)
    const bindHost = this.config.bindInterface || '0.0.0.0'

    const tryListen = (portToTry, attemptsLeft) =>
      new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
          res.setHeader('Access-Control-Allow-Origin', '*')
          if (req.method === 'GET' && req.url === '/p2p/ping') {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                ok: true,
                user: { ...this.selfUser, ip: this.getActiveLocalIp(), port: this.config.port }
              })
            )
            return
          }

          if (req.method === 'POST' && req.url === '/p2p/event') {
            const chunks = []
            req.on('data', (chunk) => {
              chunks.push(chunk)
            })
            req.on('end', () => {
              try {
                const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
                const remoteIp = (req.socket.remoteAddress || '').replace(/^::ffff:/, '')
                if (!isIpInSubnets(remoteIp, this.config.whitelistSubnets)) {
                  res.writeHead(403)
                  res.end(JSON.stringify({ error: 'IP not in whitelist subnets' }))
                  return
                }

                // Auto-save file in per-peer IP subfolder if enabled
                if (
                  payload.type === 'message:new' &&
                  payload.data?.msgType === 'file' &&
                  this.config.autoAcceptFiles &&
                  this.config.autoSaveDir &&
                  typeof payload.data.content === 'string'
                ) {
                  const match = payload.data.content.match(/^data:([^;]+);base64,(.+)$/)
                  if (match) {
                    const safeName = path.basename(payload.data.fileName || `file-${Date.now()}.bin`)
                    const senderTag = String(payload.data.senderName || '同事').replace(/[\\/:*?"<>|]/g, '_')
                    const peerDir = path.join(this.config.autoSaveDir, `${senderTag}_${remoteIp || 'unknown'}`)
                    fs.mkdirSync(peerDir, { recursive: true })
                    const targetPath = path.join(peerDir, safeName)
                    fs.writeFileSync(targetPath, Buffer.from(match[2], 'base64'))
                    payload.data.savedLocalPath = targetPath
                  }
                }

                this.onIncomingEvent(payload)
                res.writeHead(200, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ ok: true }))
              } catch (err) {
                res.writeHead(400)
                res.end(JSON.stringify({ error: err.message }))
              }
            })
            return
          }

          if (req.method === 'POST' && req.url === '/p2p/file') {
            const remoteIp = (req.socket.remoteAddress || '').replace(/^::ffff:/, '')
            if (!isIpInSubnets(remoteIp, this.config.whitelistSubnets)) {
              res.writeHead(403)
              res.end(JSON.stringify({ error: 'IP not in whitelist subnets' }))
              req.destroy()
              return
            }
            let meta = {}
            try {
              const rawMeta = req.headers['x-nvv-meta'] || ''
              meta = JSON.parse(Buffer.from(String(rawMeta), 'base64').toString('utf8'))
            } catch {
              res.writeHead(400)
              res.end(JSON.stringify({ error: 'Invalid file metadata' }))
              req.destroy()
              return
            }
            const baseSaveDir = this.config.autoSaveDir || path.join(os.tmpdir(), 'NVV-Link')
            const senderTag = String(meta.senderName || '同事').replace(/[\\/:*?"<>|]/g, '_')
            const saveDir = path.join(baseSaveDir, `${senderTag}_${remoteIp || 'unknown'}`)
            fs.mkdirSync(saveDir, { recursive: true })
            const safeName = path.basename(meta.fileName || `file-${Date.now()}.bin`)
            const targetPath = path.join(saveDir, safeName)
            const ws = fs.createWriteStream(targetPath)
            req.pipe(ws)
            ws.on('finish', () => {
              this.onIncomingEvent({
                type: 'message:new',
                data: {
                  ...meta,
                  msgType: 'file',
                  content: '',
                  savedLocalPath: targetPath
                }
              })
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: true }))
            })
            ws.on('error', (err) => {
              res.writeHead(500)
              res.end(JSON.stringify({ error: err.message }))
            })
            return
          }

          res.writeHead(404)
          res.end()
        })

        server.once('error', (err) => {
          if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
            const nextPort = attemptsLeft === 1 ? 0 : portToTry + 1
            console.warn(`[LAN-P2P] Port ${portToTry} in use, trying ${nextPort || 'ephemeral'}...`)
            tryListen(nextPort, attemptsLeft - 1).then(resolve, reject)
          } else {
            reject(err)
          }
        })

        server.listen(portToTry, bindHost, () => {
          this.httpServer = server
          const addr = server.address()
          if (addr && typeof addr === 'object' && addr.port) {
            this.config.port = addr.port
          }
          resolve()
        })
      })

    return tryListen(basePort, 10)
  }

  _startUdpDiscovery() {
    return new Promise((resolve) => {
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true })
      this.udpSocket = sock

      let settled = false
      sock.once('error', (err) => {
        console.warn('[LAN-P2P] UDP discovery warning:', err.message)
        if (!settled) {
          settled = true
          resolve()
        }
      })

      sock.on('message', (msg, rinfo) => {
        try {
          const parsed = JSON.parse(msg.toString('utf8'))
          if (parsed.type === 'nvv:offline' && parsed.userId) {
            if (this.peers.delete(parsed.userId)) {
              this.onPeersChange(this.getPeersList())
            }
            return
          }
          if (parsed.type !== 'nvv:presence' || !parsed.user) return
          if (parsed.user.id === this.selfUser.id) return

          const peerIp = rinfo.address.replace(/^::ffff:/, '')
          if (!isIpInSubnets(peerIp, this.config.whitelistSubnets)) return

          const peer = {
            ...parsed.user,
            ip: peerIp,
            port: parsed.user.port || 3001,
            online: true,
            lastSeen: Date.now()
          }
          const prev = this.peers.get(peer.id)
          this.peers.set(peer.id, peer)
          if (!prev || prev.name !== peer.name || prev.status !== peer.status || prev.ip !== peer.ip || prev.appVersion !== peer.appVersion || prev.bio !== peer.bio) {
            this.onPeersChange(this.getPeersList())
          }
        } catch {
          // ignore malformed packet
        }
      })

      sock.bind(DISCOVERY_PORT, () => {
        if (!settled) {
          settled = true
          this.udpSocket = sock
          sock.on('error', (err) => {
            console.warn('[LAN-P2P] UDP runtime warning:', err.message)
          })
          try {
            sock.setBroadcast(true)
          } catch {
            // ignore
          }
          this._broadcastPresence()
          this.sweepLocalSubnets()
          this.broadcastTimer = setInterval(() => this._broadcastPresence(), 2500)
          this.pruneTimer = setInterval(() => this._prunePeers(), 5000)
          resolve()
        }
      })
    })
  }

  _broadcastPresence() {
    if (!this.udpSocket) return
    const payload = Buffer.from(
      JSON.stringify({
        type: 'nvv:presence',
        user: {
          ...this.selfUser,
          ip: this.getActiveLocalIp(),
          port: Number(this.config.port || 3001)
        }
      })
    )
    const nics = getNetworkInterfacesList()
    const targets = computeBroadcastTargets(this.config.whitelistSubnets, nics)
    for (const target of targets) {
      try {
        this.udpSocket.send(payload, 0, payload.length, DISCOVERY_PORT, target)
      } catch {
        // ignore unreachable subnet
      }
    }
  }

  // Unicast /24 sweep fallback for corporate switches/VLANs (e.g. 172.16.x.x) that drop UDP broadcasts
  sweepLocalSubnets() {
    if (!this.udpSocket) return
    const payload = Buffer.from(
      JSON.stringify({
        type: 'nvv:presence',
        user: {
          ...this.selfUser,
          ip: this.getActiveLocalIp(),
          port: Number(this.config.port || 3001)
        }
      })
    )
    const nics = getNetworkInterfacesList()
    const prefixes = new Set()
    for (const nic of nics) {
      if (!isIpInSubnets(nic.address, this.config.whitelistSubnets)) continue
      const parts = nic.address.split('.')
      if (parts.length === 4) prefixes.add(`${parts[0]}.${parts[1]}.${parts[2]}`)
    }
    for (const cidr of this.config.whitelistSubnets || []) {
      const [netStr, prefixStr] = String(cidr).trim().split('/')
      if (Number(prefixStr) === 24) {
        const parts = netStr.split('.')
        if (parts.length === 4) prefixes.add(`${parts[0]}.${parts[1]}.${parts[2]}`)
      }
    }
    for (const prefix of prefixes) {
      for (let i = 1; i <= 254; i++) {
        const ip = `${prefix}.${i}`
        if (nics.some((n) => n.address === ip)) continue
        try {
          this.udpSocket.send(payload, 0, payload.length, DISCOVERY_PORT, ip)
        } catch {
          // ignore
        }
      }
    }
  }

  _prunePeers() {
    const now = Date.now()
    let changed = false
    for (const [id, peer] of this.peers.entries()) {
      if (!isIpInSubnets(peer.ip, this.config.whitelistSubnets) || now - peer.lastSeen > 12000) {
        this.peers.delete(id)
        changed = true
      }
    }
    if (changed) {
      this.onPeersChange(this.getPeersList())
    }
  }

  getPeersList() {
    return Array.from(this.peers.values())
  }

  async sendEventToPeers(targetUserIds, eventPayload) {
    const body = JSON.stringify(eventPayload)
    const results = []
    const fallbackIp = eventPayload?.data?.sessionMeta?.peerIp || ''

    for (const uid of targetUserIds) {
      if (uid === this.selfUser.id) continue
      let peer = this.peers.get(uid)
      if (!peer && fallbackIp) {
        peer = Array.from(this.peers.values()).find((p) => p.ip === fallbackIp)
      }
      if (!peer || !peer.ip) continue
      results.push(this._postJson(peer.ip, peer.port || 3001, '/p2p/event', body))
    }
    if (results.length === 0) return { ok: false, deliveredCount: 0 }
    const settled = await Promise.allSettled(results)
    const deliveredCount = settled.filter((r) => r.status === 'fulfilled' && r.value === true).length
    return { ok: deliveredCount > 0, deliveredCount }
  }

  async sendFileToPeers(targetUserIds, filePath, msgMeta) {
    if (!filePath || !fs.existsSync(filePath)) return { ok: false, deliveredCount: 0, error: 'File not found' }
    const results = []
    const fallbackIp = msgMeta?.sessionMeta?.peerIp || ''
    for (const uid of targetUserIds) {
      if (uid === this.selfUser.id) continue
      let peer = this.peers.get(uid)
      if (!peer && fallbackIp) {
        peer = Array.from(this.peers.values()).find((p) => p.ip === fallbackIp)
      }
      if (!peer || !peer.ip) continue
      results.push(this._streamFile(peer.ip, peer.port || 3001, filePath, msgMeta))
    }
    if (results.length === 0) return { ok: false, deliveredCount: 0 }
    const settled = await Promise.allSettled(results)
    const deliveredCount = settled.filter((r) => r.status === 'fulfilled' && r.value === true).length
    return { ok: deliveredCount > 0, deliveredCount }
  }

  _streamFile(host, port, filePath, msgMeta) {
    return new Promise((resolve, reject) => {
      let stat
      try {
        stat = fs.statSync(filePath)
      } catch (err) {
        reject(err)
        return
      }
      const metaCopy = { ...msgMeta, content: '', filePath: '' }
      const metaHeader = Buffer.from(JSON.stringify(metaCopy), 'utf8').toString('base64')
      const req = http.request(
        {
          hostname: host,
          port: Number(port),
          path: '/p2p/file',
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Length': stat.size,
            'x-nvv-meta': metaHeader
          }
        },
        (res) => {
          res.resume()
          resolve(res.statusCode === 200)
        }
      )
      req.on('error', reject)
      const rs = fs.createReadStream(filePath)
      rs.on('error', (err) => {
        req.destroy(err)
        reject(err)
      })
      rs.pipe(req)
    })
  }

  _postJson(host, port, urlPath, bodyStr) {
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: host,
          port: Number(port),
          path: urlPath,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(bodyStr)
          },
          timeout: 4000
        },
        (res) => {
          res.resume()
          resolve(res.statusCode === 200)
        }
      )
      req.on('error', reject)
      req.on('timeout', () => {
        req.destroy()
        reject(new Error('timeout'))
      })
      req.write(bodyStr)
      req.end()
    })
  }

  getStatus() {
    return {
      running: !!this.httpServer,
      localIp: this.getActiveLocalIp(),
      port: Number(this.config.port || 3001),
      discoveryPort: DISCOVERY_PORT,
      peerCount: this.peers.size,
      nics: getNetworkInterfacesList()
    }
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
    if (this.udpSocket) {
      try {
        const offlineBuf = Buffer.from(JSON.stringify({ type: 'nvv:offline', userId: this.selfUser.id }))
        const nics = getNetworkInterfacesList()
        const targets = new Set(computeBroadcastTargets(this.config.whitelistSubnets, nics))
        for (const p of this.peers.values()) {
          if (p.ip) targets.add(p.ip)
        }
        for (const target of targets) {
          try {
            this.udpSocket.send(offlineBuf, 0, offlineBuf.length, DISCOVERY_PORT, target)
          } catch {
            // ignore
          }
        }
        await new Promise((r) => setTimeout(r, 60))
        this.udpSocket.close()
      } catch {
        // ignore
      }
      this.udpSocket = null
    }
    if (this.httpServer) {
      await new Promise((resolve) => {
        this.httpServer.close(() => resolve())
      })
      this.httpServer = null
    }
  }
}

module.exports = {
  LanP2pEngine,
  isIpInCidr,
  isIpInSubnets,
  getNetworkInterfacesList
}
