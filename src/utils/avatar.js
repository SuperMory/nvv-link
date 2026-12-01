const PALETTE = [
  '#2F7CF6',
  '#3B82F6',
  '#2B7CD3',
  '#0EA5E9',
  '#10B981',
  '#6366F1',
  '#F59E0B',
  '#EC4899',
  '#14B8A6'
]

export function getAvatarColor(seed = '') {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }
  return PALETTE[Math.abs(hash) % PALETTE.length]
}

export function getShortName(name = '') {
  const clean = name.trim()
  if (!clean) return '员'
  // If Chinese characters >= 2, take last 2 chars like WeCom default avatars
  if (/[\u4e00-\u9fa5]/.test(clean)) {
    return clean.length >= 2 ? clean.slice(-2) : clean
  }
  return clean.slice(0, 2).toUpperCase()
}
