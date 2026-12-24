const changelogModules = import.meta.glob('../../changelogs/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
})

/**
 * Parse a version string like "v1.2.9" or "1.2.0" into [major, minor, patch].
 */
export function parseSemver(version) {
  const cleaned = String(version || '')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
  if (!cleaned) return null
  const parts = cleaned.split('.').map((n) => Number.parseInt(n, 10))
  if (parts.length === 0 || parts.some((n) => !Number.isFinite(n) || n < 0)) return null
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0]
}

/**
 * Compare two semver strings: -1 if a < b, 0 if a == b, 1 if a > b.
 */
export function compareSemver(a, b) {
  const pa = parseSemver(a) || [0, 0, 0]
  const pb = parseSemver(b) || [0, 0, 0]
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1
    if (pa[i] < pb[i]) return -1
  }
  return 0
}

/**
 * Given a list of { version, content } entries, return the first entry
 * whose version is <= targetVersion (sorted descending by semver).
 */
export function matchChangelogForVersion(entries, targetVersion) {
  const list = Array.isArray(entries) ? entries.filter((e) => e && parseSemver(e.version)) : []
  if (list.length === 0) return null
  const sorted = [...list].sort((a, b) => compareSemver(b.version, a.version))
  if (!parseSemver(targetVersion)) return sorted[0]
  return sorted.find((entry) => compareSemver(entry.version, targetVersion) <= 0) || null
}

/**
 * Load all Markdown changelogs bundled from /changelogs/*.md.
 */
export function getBuiltinChangelogEntries() {
  const entries = []
  for (const [filePath, content] of Object.entries(changelogModules)) {
    const match = filePath.match(/\/([^/]+)\.md$/i)
    if (!match) continue
    const rawName = match[1]
    const parsed = parseSemver(rawName)
    if (!parsed) continue
    entries.push({
      version: parsed.join('.'),
      tag: rawName.startsWith('v') ? rawName : `v${parsed.join('.')}`,
      content: String(content || '').trim()
    })
  }
  return entries.sort((a, b) => compareSemver(b.version, a.version))
}

export function getChangelogForVersion(targetVersion) {
  return matchChangelogForVersion(getBuiltinChangelogEntries(), targetVersion)
}
