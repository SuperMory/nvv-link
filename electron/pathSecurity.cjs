const path = require('path')

const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i

const DANGEROUS_AUTO_ACCEPT_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.ps1', '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh',
  '.msi', '.msp', '.scr', '.hta', '.cpl', '.lnk', '.reg', '.pif', '.com',
  '.sh', '.bash', '.zsh', '.deb', '.rpm', '.appimage', '.jar', '.dll', '.sys'
])

/**
 * Check whether a filename has a potentially dangerous executable/script extension.
 */
function isDangerousFileExtension(fileName) {
  const ext = path.extname(String(fileName || '').trim()).toLowerCase()
  return Boolean(ext && DANGEROUS_AUTO_ACCEPT_EXTS.has(ext))
}

/**
 * Sanitize a single filename or folder segment against path traversal,
 * Windows/POSIX separators, control characters, and reserved dot/device names.
 */
function sanitizeFilename(input, fallback = 'file.bin') {
  const raw = String(input || '')
    .replace(/\0/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim()

  // Extract last segment just in case, and strip leading dots to prevent hidden/dot-traversal names
  let cleaned = raw.replace(/^\.+/, '').trim()
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback
  }
  if (WINDOWS_RESERVED_NAMES.test(cleaned)) {
    cleaned = `_${cleaned}`
  }
  return cleaned.slice(0, 180)
}

/**
 * Resolve a child path inside `baseDir` and guarantee containment.
 * Throws an Error if the resolved path escapes `baseDir`.
 */
function resolveSafeChildPath(baseDir, ...segments) {
  const resolvedBase = path.resolve(baseDir)
  const safeSegments = segments.map((seg, idx) =>
    sanitizeFilename(seg, idx === segments.length - 1 ? `file-${Date.now()}.bin` : 'folder')
  )
  const target = path.resolve(resolvedBase, ...safeSegments)
  if (target !== resolvedBase && !target.startsWith(resolvedBase + path.sep)) {
    throw new Error('Unsafe path traversal detected')
  }
  return target
}

module.exports = {
  sanitizeFilename,
  resolveSafeChildPath,
  isDangerousFileExtension
}
