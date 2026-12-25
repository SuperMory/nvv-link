import { currentLocale } from './i18n'

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const pad2 = (n) => String(n).padStart(2, '0')

function toEpochMs(input) {
  if (input === null || input === undefined || input === '') return NaN
  if (input instanceof Date) return input.getTime()
  const num = Number(input)
  if (Number.isFinite(num)) return num
  const parsed = Date.parse(input)
  return Number.isFinite(parsed) ? parsed : NaN
}

/**
 * Extract calendar/clock parts in Beijing Time (UTC+8), independent of host OS timezone.
 */
export function getBeijingParts(input) {
  const ms = toEpochMs(input)
  if (!Number.isFinite(ms)) return null
  const bj = new Date(ms + BEIJING_OFFSET_MS)
  return {
    ms,
    year: bj.getUTCFullYear(),
    month: bj.getUTCMonth() + 1,
    day: bj.getUTCDate(),
    weekday: bj.getUTCDay(),
    hour: bj.getUTCHours(),
    minute: bj.getUTCMinutes(),
    second: bj.getUTCSeconds()
  }
}

/**
 * Format timestamp for session list (e.g., "09:01", "2分钟前", "昨天", "周一", "11/20") in Beijing Time.
 */
export function formatSessionTime(ts, nowTs = Date.now()) {
  const date = getBeijingParts(ts)
  const now = getBeijingParts(nowTs)
  if (!date || !now) return ''

  const isEn = currentLocale.value === 'en-US'
  const diffMs = now.ms - date.ms
  if (diffMs >= 0 && diffMs < 60 * 1000) {
    return isEn ? 'Just now' : '刚刚'
  }
  if (diffMs >= 0 && diffMs >= 60 * 1000 && diffMs < 60 * 60 * 1000 && isSameDay(now.ms, date.ms)) {
    const mins = Math.floor(diffMs / 60000)
    return isEn ? `${mins}m ago` : `${mins}分钟前`
  }
  if (isSameDay(now.ms, date.ms)) {
    return formatHM(date.ms)
  }

  if (isSameDay(now.ms - DAY_MS, date.ms)) {
    return isEn ? 'Yesterday' : '昨天'
  }

  const weekDays = isEn
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  if (diffMs >= 0 && diffMs < 7 * DAY_MS) {
    return weekDays[date.weekday]
  }

  return `${pad2(date.month)}/${pad2(date.day)}`
}

/**
 * Format timestamp for chat stream divider (e.g., "08:26", "昨天 14:20") in Beijing Time.
 */
export function formatMessageTime(ts, nowTs = Date.now()) {
  const date = getBeijingParts(ts)
  const now = getBeijingParts(nowTs)
  if (!date || !now) return ''
  const isEn = currentLocale.value === 'en-US'

  if (isSameDay(now.ms, date.ms)) {
    return formatHM(date.ms)
  }
  if (isSameDay(now.ms - DAY_MS, date.ms)) {
    return isEn ? `Yesterday ${formatHM(date.ms)}` : `昨天 ${formatHM(date.ms)}`
  }
  return isEn
    ? `${pad2(date.month)}/${pad2(date.day)} ${formatHM(date.ms)}`
    : `${date.month}月${date.day}日 ${formatHM(date.ms)}`
}

export function formatHM(input) {
  const p = getBeijingParts(input)
  if (!p) return ''
  return `${pad2(p.hour)}:${pad2(p.minute)}`
}

export function formatHMS(input) {
  const p = getBeijingParts(input)
  if (!p) return ''
  return `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`
}

export function formatBeijingDate(input) {
  const p = getBeijingParts(input)
  if (!p) return ''
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`
}

export function formatFileDate(ts, nowTs = Date.now()) {
  if (!ts) return ''
  const p = getBeijingParts(ts)
  if (!p) return ''
  if (isSameDay(ts, nowTs)) {
    return `${pad2(p.hour)}:${pad2(p.minute)}`
  }
  return `${p.year}年${p.month}月${p.day}日`
}

export function formatFileGroupLabel(ts, nowTs = Date.now()) {
  const p = getBeijingParts(ts || 0)
  if (!p) return ''
  if (isSameDay(p.ms, nowTs)) return '今天'
  return `${p.year}年${p.month}月`
}

export function formatBackupStamp(ts = Date.now()) {
  const p = getBeijingParts(ts)
  if (!p) return ''
  return `${p.year}${pad2(p.month)}${pad2(p.day)}-${pad2(p.hour)}${pad2(p.minute)}`
}

export function isSameDay(a, b) {
  const pa = getBeijingParts(a)
  const pb = getBeijingParts(b)
  if (!pa || !pb) return false
  return pa.year === pb.year && pa.month === pb.month && pa.day === pb.day
}

/**
 * Group messages by 5-minute interval threshold
 */
export function shouldShowTimestamp(prevTs, currTs) {
  if (!prevTs) return true
  return currTs - prevTs > 5 * 60 * 1000
}

export function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
