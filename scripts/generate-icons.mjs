import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const iconDir = path.join(rootDir, 'build/icons')
const pubDir = path.join(rootDir, 'public')
const assetsDir = path.join(rootDir, 'src/assets')
const sourcePngPath = path.join(rootDir, 'build/icon-source.png')

fs.mkdirSync(iconDir, { recursive: true })
fs.mkdirSync(pubDir, { recursive: true })
fs.mkdirSync(assetsDir, { recursive: true })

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
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const stride = width * 4 + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0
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

function decodePngRgba(pngBuf) {
  let offset = 8
  let width = 0
  let height = 0
  let colorType = 6
  const idatChunks = []
  while (offset + 8 <= pngBuf.length) {
    const length = pngBuf.readUInt32BE(offset)
    const type = pngBuf.toString('ascii', offset + 4, offset + 8)
    const data = pngBuf.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      colorType = data[9]
    } else if (type === 'IDAT') {
      idatChunks.push(data)
    } else if (type === 'IEND') {
      break
    }
    offset += 12 + length
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks))
  const bpp = colorType === 6 ? 4 : 3
  const stride = width * bpp + 1
  const out = Buffer.alloc(width * height * 4)
  const paeth = (a, b, c) => {
    const p = a + b - c
    const pa = Math.abs(p - a)
    const pb = Math.abs(p - b)
    const pc = Math.abs(p - c)
    if (pa <= pb && pa <= pc) return a
    if (pb <= pc) return b
    return c
  }
  const recon = Buffer.alloc(width * height * bpp)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * stride]
    const rowOff = y * width * bpp
    const prevOff = (y - 1) * width * bpp
    for (let x = 0; x < width * bpp; x++) {
      const val = raw[y * stride + 1 + x]
      const left = x >= bpp ? recon[rowOff + x - bpp] : 0
      const up = y > 0 ? recon[prevOff + x] : 0
      const upLeft = y > 0 && x >= bpp ? recon[prevOff + x - bpp] : 0
      let cur = val
      if (filter === 1) cur = (val + left) & 0xff
      else if (filter === 2) cur = (val + up) & 0xff
      else if (filter === 3) cur = (val + ((left + up) >> 1)) & 0xff
      else if (filter === 4) cur = (val + paeth(left, up, upLeft)) & 0xff
      recon[rowOff + x] = cur
    }
    for (let px = 0; px < width; px++) {
      const sIdx = rowOff + px * bpp
      const dIdx = (y * width + px) * 4
      out[dIdx] = recon[sIdx]
      out[dIdx + 1] = recon[sIdx + 1]
      out[dIdx + 2] = recon[sIdx + 2]
      out[dIdx + 3] = bpp === 4 ? recon[sIdx + 3] : 255
    }
  }
  return { width, height, rgba: out }
}

function resizeRgbaBilinear(src, targetSize) {
  const { width: sw, height: sh, rgba } = src
  const dst = Buffer.alloc(targetSize * targetSize * 4)
  const scaleX = sw / targetSize
  const scaleY = sh / targetSize
  for (let dy = 0; dy < targetSize; dy++) {
    for (let dx = 0; dx < targetSize; dx++) {
      // Box/super-sampled average for crisp downscaling and bilinear fallback for upscaling
      const xStart = dx * scaleX
      const xEnd = (dx + 1) * scaleX
      const yStart = dy * scaleY
      const yEnd = (dy + 1) * scaleY
      const ix0 = Math.max(0, Math.floor(xStart))
      const ix1 = Math.min(sw - 1, Math.floor(xEnd))
      const iy0 = Math.max(0, Math.floor(yStart))
      const iy1 = Math.min(sh - 1, Math.floor(yEnd))
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let wSum = 0
      for (let sy = iy0; sy <= iy1; sy++) {
        const wy = Math.min(yEnd, sy + 1) - Math.max(yStart, sy)
        if (wy <= 0) continue
        for (let sx = ix0; sx <= ix1; sx++) {
          const wx = Math.min(xEnd, sx + 1) - Math.max(xStart, sx)
          if (wx <= 0) continue
          const w = wx * wy
          const idx = (sy * sw + sx) * 4
          const sa = rgba[idx + 3] / 255
          r += rgba[idx] * sa * w
          g += rgba[idx + 1] * sa * w
          b += rgba[idx + 2] * sa * w
          a += rgba[idx + 3] * w
          wSum += w
        }
      }
      const dIdx = (dy * targetSize + dx) * 4
      if (wSum > 0 && a > 0) {
        const outA = a / wSum
        const factor = outA / 255
        dst[dIdx] = Math.min(255, Math.round(r / wSum / factor))
        dst[dIdx + 1] = Math.min(255, Math.round(g / wSum / factor))
        dst[dIdx + 2] = Math.min(255, Math.round(b / wSum / factor))
        dst[dIdx + 3] = Math.min(255, Math.round(outA))
      }
    }
  }
  return dst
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

if (!fs.existsSync(sourcePngPath)) {
  throw new Error(`Missing source icon PNG: ${sourcePngPath}`)
}

const master = decodePngRgba(fs.readFileSync(sourcePngPath))
const sizes = [16, 32, 48, 64, 128, 256, 512]
const pngMap = {}
for (const s of sizes) {
  const rgba = resizeRgbaBilinear(master, s)
  const png = encodePng(s, s, rgba)
  pngMap[s] = png
  fs.writeFileSync(path.join(iconDir, `${s}x${s}.png`), png)
}

fs.writeFileSync(path.join(iconDir, 'icon.png'), pngMap[512])
fs.writeFileSync(path.join(iconDir, 'tray.png'), pngMap[32])

const icoBuf = buildIco([
  { size: 16, data: pngMap[16] },
  { size: 32, data: pngMap[32] },
  { size: 48, data: pngMap[48] },
  { size: 256, data: pngMap[256] }
])
fs.writeFileSync(path.join(iconDir, 'icon.ico'), icoBuf)

fs.writeFileSync(path.join(pubDir, '256x256.png'), pngMap[256])
fs.writeFileSync(path.join(pubDir, 'tray.png'), pngMap[32])
fs.writeFileSync(path.join(pubDir, 'icon.ico'), icoBuf)
fs.writeFileSync(path.join(assetsDir, 'app-icon.png'), pngMap[256])

console.log('Generated multi-size PNG, ICO & UI assets from build/icon-source.png')
