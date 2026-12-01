import { MOCK_AUTO_REPLIES } from './mockData'

export class ImClient {
  constructor() {
    this.ws = null
    this.mode = 'mock' // 'live' | 'mock'
    this.serverUrl = ''
    this.handlers = new Map()
    this.heartbeatTimer = null
    this.reconnectTimer = null
    this.manualClose = false
    this.currentUser = null
  }

  on(event, fn) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set())
    }
    this.handlers.get(event).add(fn)
    return () => this.handlers.get(event)?.delete(fn)
  }

  emit(event, payload) {
    const set = this.handlers.get(event)
    if (!set) return
    for (const fn of set) {
      try {
        fn(payload)
      } catch (err) {
        console.error(`[ImClient] handler error for ${event}:`, err)
      }
    }
  }

  getHttpBaseUrl() {
    if (!this.serverUrl) return ''
    return this.serverUrl.replace(/^ws:/i, 'http:').replace(/^wss:/i, 'https:').replace(/\/+$/, '')
  }

  connectLive(serverUrl, userProfile) {
    this.disconnect()
    this.mode = 'live'
    this.serverUrl = this.normalizeWsUrl(serverUrl)
    this.currentUser = userProfile
    this.manualClose = false
    this._openSocket()
  }

  connectMock(userProfile) {
    this.disconnect()
    this.mode = 'mock'
    this.currentUser = userProfile
    this.emit('connection:change', 'mock')
  }

  normalizeWsUrl(input) {
    let url = (input || '').trim()
    if (!url) {
      const host = typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : '127.0.0.1'
      return `ws://${host}:3001`
    }
    if (!/^wss?:\/\//i.test(url)) {
      url = `ws://${url}`
    }
    return url
  }

  _openSocket() {
    this.emit('connection:change', 'connecting')
    try {
      const ws = new WebSocket(this.serverUrl)
      this.ws = ws

      ws.onopen = () => {
        this.emit('connection:change', 'connected')
        this.send('auth:login', this.currentUser)
        this.startHeartbeat()
      }

      ws.onmessage = (event) => {
        try {
          const { type, data } = JSON.parse(event.data)
          this.emit(type, data)
        } catch {
          // ignore malformed payload
        }
      }

      ws.onerror = () => {
        this.emit('connection:change', 'disconnected')
      }

      ws.onclose = () => {
        this.stopHeartbeat()
        if (!this.manualClose && this.mode === 'live') {
          this.emit('connection:change', 'reconnecting')
          this.reconnectTimer = setTimeout(() => {
            this._openSocket()
          }, 3000)
        } else {
          this.emit('connection:change', 'disconnected')
        }
      }
    } catch {
      this.emit('connection:change', 'disconnected')
    }
  }

  startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(() => {
      this.send('ping', { ts: Date.now() })
    }, 20000)
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  disconnect() {
    this.manualClose = true
    this.stopHeartbeat()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      try {
        this.ws.close()
      } catch {
        // ignore
      }
      this.ws = null
    }
  }

  send(type, data) {
    if (this.mode === 'live' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, data }))
      return true
    }
    return false
  }

  async uploadDataUrl(fileName, dataUrl) {
    if (this.mode !== 'live') {
      return { url: dataUrl }
    }
    const baseUrl = this.getHttpBaseUrl()
    if (!baseUrl) return { url: dataUrl }

    try {
      const resp = await fetch(`${baseUrl}/api/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName, dataUrl })
      })
      if (!resp.ok) throw new Error('upload failed')
      const res = await resp.json()
      return { url: `${baseUrl}${res.url}` }
    } catch {
      // Fallback to inline dataUrl if HTTP upload blocked
      return { url: dataUrl }
    }
  }

  simulateMockReply(session, senderContact) {
    if (this.mode !== 'mock' || !senderContact) return
    const replyText = MOCK_AUTO_REPLIES[Math.floor(Math.random() * MOCK_AUTO_REPLIES.length)]
    setTimeout(() => {
      this.emit('message:new', {
        id: `msg-mock-${Date.now()}`,
        sessionId: session.id,
        senderId: senderContact.id,
        senderName: senderContact.name,
        msgType: 'text',
        content: replyText,
        timestamp: Date.now(),
        status: 'sent',
        recalled: false
      })
    }, 900 + Math.floor(Math.random() * 600))
  }
}

export const imClient = new ImClient()
