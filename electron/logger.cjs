const fs = require('node:fs')
const path = require('node:path')
const util = require('node:util')
const zlib = require('node:zlib')

const MAX_LOG_RETENTION_DAYS = 30

function formatLocalDate(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatLocalTimestamp(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  const ms = String(date.getMilliseconds()).padStart(3, '0')
  return `${formatLocalDate(date)} ${hh}:${mm}:${ss}.${ms}`
}

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

/**
 * Create a standard ZIP archive Buffer from [{ name, data: Buffer|string }].
 */
function createZipBuffer(entries) {
  const localParts = []
  const centralParts = []
  let offset = 0
  const now = new Date()
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f)
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f)

  for (const entry of entries) {
    const nameBuf = Buffer.from(String(entry.name || 'file.txt'), 'utf8')
    const rawBuf = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data || ''), 'utf8')
    const compressed = zlib.deflateRawSync(rawBuf, { level: 6 })
    const crc = crc32(rawBuf)

    const local = Buffer.alloc(30 + nameBuf.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6) // UTF-8 filename flag
    local.writeUInt16LE(8, 8) // deflate
    local.writeUInt16LE(dosTime, 10)
    local.writeUInt16LE(dosDate, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(rawBuf.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    nameBuf.copy(local, 30)

    localParts.push(local, compressed)

    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(8, 10)
    central.writeUInt16LE(dosTime, 12)
    central.writeUInt16LE(dosDate, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(rawBuf.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    nameBuf.copy(central, 46)

    centralParts.push(central)
    offset += local.length + compressed.length
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralSize, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, ...centralParts, eocd])
}

class AppLogger {
  constructor() {
    this.logsDir = ''
    this.currentDate = ''
    this.stream = null
    this.initialized = false
  }

  init(logsDir) {
    if (this.initialized || !logsDir) return
    this.logsDir = logsDir
    try {
      fs.mkdirSync(logsDir, { recursive: true })
    } catch {}
    this.initialized = true
    this._pruneOldLogs()
    this._hookConsole()
  }

  _pruneOldLogs() {
    if (!this.logsDir) return
    try {
      const cutoff = Date.now() - MAX_LOG_RETENTION_DAYS * 86400 * 1000
      for (const name of fs.readdirSync(this.logsDir)) {
        const m = name.match(/^(\d{4}-\d{2}-\d{2})\.log$/)
        if (!m) continue
        const ts = Date.parse(`${m[1]}T00:00:00`)
        if (Number.isFinite(ts) && ts < cutoff) {
          fs.unlinkSync(path.join(this.logsDir, name))
        }
      }
    } catch {}
  }

  _ensureStream() {
    if (!this.logsDir) return null
    const today = formatLocalDate()
    if (this.stream && this.currentDate === today) return this.stream
    if (this.stream) {
      try { this.stream.end() } catch {}
      this.stream = null
    }
    this.currentDate = today
    try {
      fs.mkdirSync(this.logsDir, { recursive: true })
      this.stream = fs.createWriteStream(path.join(this.logsDir, `${today}.log`), { flags: 'a', encoding: 'utf8' })
      this.stream.on('error', () => {})
    } catch {
      this.stream = null
    }
    return this.stream
  }

  write(level, ...args) {
    const line = `[${formatLocalTimestamp()}] [${String(level || 'INFO').toUpperCase()}] ${util.format(...args)}\n`
    const s = this._ensureStream()
    if (s) {
      try { s.write(line) } catch {}
    }
  }

  _hookConsole() {
    const origLog = console.log.bind(console)
    const origInfo = console.info.bind(console)
    const origWarn = console.warn.bind(console)
    const origError = console.error.bind(console)

    console.log = (...args) => {
      origLog(...args)
      this.write('INFO', ...args)
    }
    console.info = (...args) => {
      origInfo(...args)
      this.write('INFO', ...args)
    }
    console.warn = (...args) => {
      origWarn(...args)
      this.write('WARN', ...args)
    }
    console.error = (...args) => {
      origError(...args)
      this.write('ERROR', ...args)
    }

    process.on('uncaughtException', (err) => {
      this.write('FATAL', 'uncaughtException:', err && err.stack ? err.stack : err)
    })
    process.on('unhandledRejection', (reason) => {
      this.write('ERROR', 'unhandledRejection:', reason && reason.stack ? reason.stack : reason)
    })
  }

  listLogFiles(startDate = '', endDate = '') {
    if (!this.logsDir || !fs.existsSync(this.logsDir)) return []
    const files = []
    for (const name of fs.readdirSync(this.logsDir)) {
      const m = name.match(/^(\d{4}-\d{2}-\d{2})\.log$/)
      if (!m) continue
      const date = m[1]
      if (startDate && date < startDate) continue
      if (endDate && date > endDate) continue
      const fullPath = path.join(this.logsDir, name)
      try {
        const st = fs.statSync(fullPath)
        if (st.isFile()) {
          files.push({ name, date, size: st.size, fullPath })
        }
      } catch {}
    }
    return files.sort((a, b) => a.date.localeCompare(b.date))
  }

  getSummary() {
    const files = this.listLogFiles()
    const totalBytes = files.reduce((sum, f) => sum + f.size, 0)
    return {
      dir: this.logsDir,
      fileCount: files.length,
      totalBytes,
      minDate: files[0]?.date || '',
      maxDate: files[files.length - 1]?.date || '',
      dates: files.map((f) => f.date)
    }
  }

  exportZip({ startDate = '', endDate = '', destPath, envInfo = {} }) {
    const files = this.listLogFiles(startDate, endDate)
    if (files.length === 0) {
      return { ok: false, error: '所选时间段内暂无运行日志' }
    }
    const entries = [
      {
        name: 'env-info.txt',
        data: [
          `App: ${envInfo.appName || 'nvv-link'}`,
          `Version: ${envInfo.version || ''}`,
          `Platform: ${envInfo.platform || process.platform} (${envInfo.arch || process.arch})`,
          `OS Release: ${envInfo.osRelease || ''}`,
          `Electron: ${envInfo.electron || process.versions.electron || ''}`,
          `Node: ${process.version}`,
          `Range: ${startDate || 'ALL'} ~ ${endDate || 'ALL'}`,
          `ExportedAt: ${formatLocalTimestamp()}`
        ].join('\n')
      }
    ]
    for (const f of files) {
      entries.push({
        name: f.name,
        data: fs.readFileSync(f.fullPath)
      })
    }
    const zipBuf = createZipBuffer(entries)
    fs.writeFileSync(destPath, zipBuf)
    return {
      ok: true,
      filePath: destPath,
      fileCount: files.length,
      totalBytes: zipBuf.length
    }
  }

  close() {
    if (this.stream) {
      try { this.stream.end() } catch {}
      this.stream = null
    }
  }
}

module.exports = {
  appLogger: new AppLogger(),
  createZipBuffer,
  formatLocalDate
}
