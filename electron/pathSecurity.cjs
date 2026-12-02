const path = require('path')

/**
 * Sanitize a single filename or folder segment against path traversal,
 * Windows/POSIX separators, control characters, and reserved dot names.
 */
function sanitizeFilename(input, fallback = 'file.bin') {
  const raw = String(input || '')
    .replace(/\0/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim()

  // Extract last segment just in case, and strip leading dots to prevent hidden/dot-traversal names
  const cleaned = raw.replace(/^\.+/, '').trim()
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback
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
  resolveSafeChildPath
}
