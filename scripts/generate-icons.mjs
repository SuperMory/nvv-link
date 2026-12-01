import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const iconDir = path.resolve(__dirname, '../build/icons')
fs.mkdirSync(iconDir, { recursive: true })

// CRC32 helper for PNG chunks
const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  crcTable[n] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  const combined = Buffer.concat([typeBuf, data])
  crcBuf.writeUInt32BE(crc32(combined), 0)
  return Buffer.concat([len, combined, crcBuf])
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const stride = width * 4 + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0 // filter none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4)
  }
  const compressed = zlib.deflateSync(raw, { level: 9 })

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0))
  ])
}

function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4)
  const pad = size * 0.06
  const r = size * 0.22
  const min = pad
  const max = size - pad

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      // Signed distance to rounded rect
      const cx = Math.max(min + r, Math.min(max - r, x + 0.5))
      const cy = Math.max(min + r, Math.min(max - r, y + 0.5))
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const inRect =
        x + 0.5 >= min &&
        x + 0.5 <= max &&
        y + 0.5 >= min &&
        y + 0.5 <= max &&
        (x + 0.5 >= min + r && x + 0.5 <= max - r
          ? true
          : y + 0.5 >= min + r && y + 0.5 <= max - r
            ? true
            : dx * dx + dy * dy <= r * r)

      if (!inRect) {
        buf[idx] = 0
        buf[idx + 1] = 0
        buf[idx + 2] = 0
        buf[idx + 3] = 0
        continue
      }

      // Corporate gradient blue (#2F7CF6 -> #1F62D6)
      const t = (x + y) / (2 * size)
      let cr = Math.round(47 - t * 16)
      let cg = Math.round(124 - t * 26)
      let cb = Math.round(246 - t * 32)
      let ca = 255

      // White speech bubble in center
      const nx = (x + 0.5) / size
      const ny = (y + 0.5) / size
      const ex = (nx - 0.5) / 0.28
      const ey = (ny - 0.47) / 0.22
      const inBubble = ex * ex + ey * ey <= 1.0
      // Speech tail triangle bottom-left
      const inTail =
        nx >= 0.30 &&
        nx <= 0.45 &&
        ny >= 0.62 &&
        ny <= 0.75 &&
        ny - 0.62 <= (0.45 - nx) * 0.9

      if (inBubble || inTail) {
        cr = 255
        cg = 255
        cb = 255
      }

      // 3 blue dots inside bubble
      const dotR = 0.036
      const dots = [0.39, 0.5, 0.61]
      for (const d of dots) {
        const ddx = nx - d
        const ddy = ny - 0.47
        if (ddx * ddx + ddy * ddy <= dotR * dotR) {
          cr = 47
          cg = 124
          cb = 246
        }
      }

      buf[idx] = cr
      buf[idx + 1] = cg
      buf[idx + 2] = cb
      buf[idx + 3] = ca
    }
  }
  return encodePng(size, size, buf)
}

function buildIco(pngEntries) {
  const count = pngEntries.length
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(count, 4)

  const dirEntries = []
  let offset = 6 + count * 16
  for (const { size, data } of pngEntries) {
    const entry = Buffer.alloc(16)
    entry[0] = size >= 256 ? 0 : size
    entry[1] = size >= 256 ? 0 : size
    entry[2] = 0
    entry[3] = 0
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(data.length, 8)
    entry.writeUInt32LE(offset, 12)
    dirEntries.push(entry)
    offset += data.length
  }

  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.data)])
}

const sizes = [16, 32, 48, 64, 128, 256, 512]
const pngMap = {}
for (const s of sizes) {
  const png = drawIcon(s)
  pngMap[s] = png
  fs.writeFileSync(path.join(iconDir, `${s}x${s}.png`), png)
}

fs.writeFileSync(path.join(iconDir, 'icon.png'), pngMap[512])
fs.writeFileSync(path.join(iconDir, 'tray.png'), pngMap[32])
fs.writeFileSync(
  path.join(iconDir, 'icon.ico'),
  buildIco([
    { size: 32, data: pngMap[32] },
    { size: 48, data: pngMap[48] },
    { size: 256, data: pngMap[256] }
  ])
)

console.log('Generated PNG & ICO icons in build/icons')
