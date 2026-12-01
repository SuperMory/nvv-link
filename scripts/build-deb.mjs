import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import crypto from 'crypto'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

function writeOctal(val, width) {
  return val.toString(8).padStart(width - 1, '0') + '\0'
}

function splitUstarPath(entryPath) {
  if (Buffer.byteLength(entryPath, 'utf8') <= 100) {
    return { name: entryPath, prefix: '' }
  }
  const idx = entryPath.indexOf('/', Math.max(0, entryPath.length - 100))
  if (idx > 0 && idx <= 155 && entryPath.length - idx - 1 <= 100) {
    return {
      prefix: entryPath.slice(0, idx),
      name: entryPath.slice(idx + 1)
    }
  }
  throw new Error(`Path too long for USTAR tar header: ${entryPath}`)
}

function createTarHeader({ name, mode, size = 0, mtime, typeflag = '0', linkname = '' }) {
  const buf = Buffer.alloc(512, 0)
  const { name: tarName, prefix } = splitUstarPath(name)

  buf.write(tarName, 0, 100, 'utf8')
  buf.write(writeOctal(mode, 8), 100, 8, 'ascii')
  buf.write(writeOctal(0, 8), 108, 8, 'ascii')
  buf.write(writeOctal(0, 8), 116, 8, 'ascii')
  buf.write(writeOctal(size, 12), 124, 12, 'ascii')
  buf.write(writeOctal(mtime, 12), 136, 12, 'ascii')
  buf.fill(0x20, 148, 156) // checksum placeholder spaces
  buf.write(typeflag, 156, 1, 'ascii')
  if (linkname) {
    buf.write(linkname, 157, 100, 'utf8')
  }
  buf.write('ustar\0', 257, 6, 'ascii')
  buf.write('00', 263, 2, 'ascii')
  buf.write('root', 265, 32, 'utf8')
  buf.write('root', 297, 32, 'utf8')
  if (prefix) {
    buf.write(prefix, 345, 155, 'utf8')
  }

  let sum = 0
  for (let i = 0; i < 512; i++) sum += buf[i]
  buf.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'ascii')
  return buf
}

export function buildTarGz(entries) {
  const mtime = Math.floor(Date.now() / 1000)
  const chunks = []

  for (const entry of entries) {
    const typeflag = entry.type === 'dir' ? '5' : entry.type === 'symlink' ? '2' : '0'
    const data = entry.data ? Buffer.from(entry.data) : Buffer.alloc(0)
    const size = typeflag === '0' ? data.length : 0

    chunks.push(
      createTarHeader({
        name: entry.name,
        mode: entry.mode,
        size,
        mtime,
        typeflag,
        linkname: entry.linkname || ''
      })
    )

    if (size > 0) {
      chunks.push(data)
      const rem = size % 512
      if (rem !== 0) {
        chunks.push(Buffer.alloc(512 - rem, 0))
      }
    }
  }

  chunks.push(Buffer.alloc(1024, 0))
  return zlib.gzipSync(Buffer.concat(chunks), { level: 9 })
}

export function buildArArchive(members) {
  const mtime = String(Math.floor(Date.now() / 1000))
  const parts = [Buffer.from('!<arch>\n', 'ascii')]

  for (const m of members) {
    const data = Buffer.from(m.data)
    const header = Buffer.alloc(60, 0x20)
    header.write(m.name.slice(0, 16), 0, 16, 'ascii')
    header.write(mtime.slice(0, 12), 16, 12, 'ascii')
    header.write('0', 28, 6, 'ascii')
    header.write('0', 34, 6, 'ascii')
    header.write('100644', 40, 8, 'ascii')
    header.write(String(data.length).slice(0, 10), 48, 10, 'ascii')
    header.write('`\n', 58, 2, 'ascii')

    parts.push(header, data)
    if (data.length % 2 === 1) {
      parts.push(Buffer.from('\n', 'ascii'))
    }
  }

  return Buffer.concat(parts)
}

function getFileMode(relPath) {
  const base = path.posix.basename(relPath)
  if (base === 'chrome-sandbox') return 0o4755
  if (
    base === 'nvv-link' ||
    base === 'chrome_crashpad_handler' ||
    base.endsWith('.so') ||
    base.includes('.so.')
  ) {
    return 0o755
  }
  return 0o644
}

function collectDirectoryEntries(srcDir, targetPrefix) {
  const dirs = new Set()
  const files = []

  function ensureParentDirs(posixDir) {
    const parts = posixDir.split('/').filter(Boolean)
    let cur = '.'
    dirs.add('./')
    for (const p of parts) {
      cur = `${cur}/${p}`
      dirs.add(`${cur}/`)
    }
  }

  function walk(currentFsDir, currentPosixRel) {
    ensureParentDirs(currentPosixRel)
    const items = fs.readdirSync(currentFsDir, { withFileTypes: true })
    for (const item of items) {
      const fsPath = path.join(currentFsDir, item.name)
      const posixRel = `${currentPosixRel}/${item.name}`
      if (item.isDirectory()) {
        walk(fsPath, posixRel)
      } else if (item.isFile()) {
        // Slim down unused Chromium locales and huge license HTML without affecting runtime features
        if (posixRel.includes('/locales/') && !['zh-CN.pak', 'zh-TW.pak', 'en-US.pak'].includes(item.name)) {
          continue
        }
        if (item.name === 'LICENSES.chromium.html') {
          continue
        }
        const data = fs.readFileSync(fsPath)
        files.push({
          type: 'file',
          name: `./${posixRel}`,
          mode: getFileMode(posixRel),
          data
        })
      }
    }
  }

  walk(srcDir, targetPrefix)
  return { dirs, files }
}

export function buildDebPackage({ arch = 'amd64', unpackedDir, outPath, version = '1.0.0' }) {
  if (!fs.existsSync(unpackedDir)) {
    throw new Error(`Unpacked Electron directory not found: ${unpackedDir}`)
  }

  const { dirs, files } = collectDirectoryEntries(unpackedDir, 'opt/NVV-Link')

  const extraDirs = [
    './usr/',
    './usr/bin/',
    './usr/share/',
    './usr/share/applications/',
    './usr/share/icons/',
    './usr/share/icons/hicolor/'
  ]
  for (const d of extraDirs) dirs.add(d)

  // Launcher script in /usr/bin/nvv-link
  files.push({
    type: 'file',
    name: './usr/bin/nvv-link',
    mode: 0o755,
    data: Buffer.from('#!/bin/sh\nexec /opt/NVV-Link/nvv-link --no-sandbox "$@"\n', 'utf8')
  })

  // UOS Desktop Entry
  const desktopContent = [
    '[Desktop Entry]',
    'Name=nvv-link',
    'Name[zh_CN]=内网Link',
    'GenericName=企业内网即时通讯',
    'Comment=轻量级企业内网即时通讯客户端',
    'Exec=/opt/NVV-Link/nvv-link --no-sandbox %U',
    'Icon=nvv-link',
    'Terminal=false',
    'Type=Application',
    'StartupWMClass=nvv-link',
    'Categories=Network;InstantMessaging;Chat;',
    ''
  ].join('\n')

  files.push({
    type: 'file',
    name: './usr/share/applications/nvv-link.desktop',
    mode: 0o644,
    data: Buffer.from(desktopContent, 'utf8')
  })

  // Hicolor icons
  const iconSizes = ['16x16', '32x32', '48x48', '64x64', '128x128', '256x256', '512x512']
  for (const sz of iconSizes) {
    const iconPath = path.join(rootDir, 'build/icons', `${sz}.png`)
    if (fs.existsSync(iconPath)) {
      dirs.add(`./usr/share/icons/hicolor/${sz}/`)
      dirs.add(`./usr/share/icons/hicolor/${sz}/apps/`)
      files.push({
        type: 'file',
        name: `./usr/share/icons/hicolor/${sz}/apps/nvv-link.png`,
        mode: 0o644,
        data: fs.readFileSync(iconPath)
      })
    }
  }

  const sortedDirs = Array.from(dirs)
    .sort()
    .map((d) => ({ type: 'dir', name: d, mode: 0o755 }))

  const dataEntries = [...sortedDirs, ...files]
  const dataTarGz = buildTarGz(dataEntries)

  // Compute installed size in KiB and md5sums
  let totalBytes = 0
  const md5Lines = []
  for (const f of files) {
    totalBytes += f.data.length
    const hash = crypto.createHash('md5').update(f.data).digest('hex')
    md5Lines.push(`${hash}  ${f.name.replace(/^\.\//, '')}`)
  }
  const installedSizeKb = Math.max(1, Math.ceil(totalBytes / 1024))

  const controlText = [
    'Package: nvv-link',
    `Version: ${version}`,
    `Architecture: ${arch}`,
    'Maintainer: Mory <mory88@126.com>',
    `Installed-Size: ${installedSizeKb}`,
    'Depends: libnotify4, libxtst6, libnss3, libsecret-1-0, libxss1, libgtk-3-0',
    'Section: net',
    'Priority: optional',
    'Homepage: http://127.0.0.1:3001',
    'Description: 轻量级企业内网即时通讯桌面客户端',
    ' 专为企业内网与国产统信 UOS 桌面环境打造的极简三栏式即时通讯工具，',
    ' 支持单聊、群聊、截图粘贴、内网文件传输与内置服务端一键启动。',
    ''
  ].join('\n')

  const postinstPath = path.join(rootDir, 'build/linux/after-install.sh')
  const postinstRaw = fs.existsSync(postinstPath)
    ? fs.readFileSync(postinstPath, 'utf8').replace(/\r\n/g, '\n')
    : '#!/bin/sh\nexit 0\n'

  const preinstRaw = [
    '#!/bin/sh',
    'set -e',
    '# Stop running previous instance so upgrade takes effect immediately without single-instance lock conflict',
    'pkill -f "/opt/NVV-Link/nvv-link" >/dev/null 2>&1 || true',
    'sleep 0.5 || true',
    'exit 0',
    ''
  ].join('\n')

  const controlTarGz = buildTarGz([
    { type: 'dir', name: './', mode: 0o755 },
    { type: 'file', name: './control', mode: 0o644, data: Buffer.from(controlText, 'utf8') },
    { type: 'file', name: './preinst', mode: 0o755, data: Buffer.from(preinstRaw, 'utf8') },
    { type: 'file', name: './postinst', mode: 0o755, data: Buffer.from(postinstRaw, 'utf8') },
    { type: 'file', name: './md5sums', mode: 0o644, data: Buffer.from(md5Lines.join('\n') + '\n', 'utf8') }
  ])

  const debBuffer = buildArArchive([
    { name: 'debian-binary', data: Buffer.from('2.0\n', 'ascii') },
    { name: 'control.tar.gz', data: controlTarGz },
    { name: 'data.tar.gz', data: dataTarGz }
  ])

  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, debBuffer)
  return { outPath, sizeBytes: debBuffer.length, fileCount: files.length, installedSizeKb }
}

// CLI entry point
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'))
  const version = pkg.version || '1.0.0'
  const archArg = process.argv.includes('--arm64') ? 'arm64' : 'amd64'
  const unpackedDirName = archArg === 'arm64' ? 'linux-arm64-unpacked' : 'linux-unpacked'
  const unpackedDir = path.join(rootDir, 'release', version, unpackedDirName)
  const outPath = path.join(rootDir, 'release', version, `nvv-link_${version}_${archArg}.deb`)

  const result = buildDebPackage({ arch: archArg, unpackedDir, outPath, version })
  console.log(
    `Built ${path.basename(result.outPath)} (${(result.sizeBytes / 1024 / 1024).toFixed(2)} MB, ${result.fileCount} files, Installed-Size: ${result.installedSizeKb} KiB)`
  )
}
