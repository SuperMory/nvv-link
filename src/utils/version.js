export const MIN_FEATURE_COMPAT_VERSION = '1.0.23'

export function parseSemver(ver) {
  const cleaned = String(ver || '').trim().replace(/^v/i, '')
  if (!cleaned) return null
  const parts = cleaned.split('.').map((n) => parseInt(n, 10))
  if (parts.some((n) => Number.isNaN(n))) return null
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0]
}

/**
 * Returns -1 if a < b, 0 if a === b, 1 if a > b. Returns null if either is unparseable.
 */
export function compareVersions(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return null
  for (let i = 0; i < 3; i++) {
    if (pa[i] < pb[i]) return -1
    if (pa[i] > pb[i]) return 1
  }
  return 0
}

/**
 * Returns true if `currentVer` is strictly older than `requiredVer`.
 */
export function isVersionOlderThan(currentVer, requiredVer) {
  if (!requiredVer) return false
  if (!currentVer) return true
  const cmp = compareVersions(currentVer, requiredVer)
  return cmp !== null && cmp < 0
}
