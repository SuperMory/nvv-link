/**
 * Format timestamp for session list (e.g., "09:01", "2分钟前", "昨天", "周一", "11/20")
 */
export function formatSessionTime(ts) {
  if (!ts) return ''
  const now = new Date()
  const date = new Date(ts)
  const diffMs = now.getTime() - date.getTime()

  if (diffMs >= 0 && diffMs < 60 * 1000) {
    return '刚刚'
  }
  if (diffMs >= 60 * 1000 && diffMs < 60 * 60 * 1000 && isSameDay(now, date)) {
    const mins = Math.floor(diffMs / 60000)
    return `${mins}分钟前`
  }
  if (isSameDay(now, date)) {
    return formatHM(date)
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (isSameDay(yesterday, date)) {
    return '昨天'
  }

  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  if (diffMs >= 0 && diffMs < 7 * 24 * 60 * 60 * 1000) {
    return weekDays[date.getDay()]
  }

  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${m}/${d}`
}

/**
 * Format timestamp for chat stream divider (e.g., "08:26", "昨天 14:20")
 */
export function formatMessageTime(ts) {
  if (!ts) return ''
  const now = new Date()
  const date = new Date(ts)
  if (isSameDay(now, date)) {
    return formatHM(date)
  }
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (isSameDay(yesterday, date)) {
    return `昨天 ${formatHM(date)}`
  }
  const m = date.getMonth() + 1
  const d = date.getDate()
  return `${m}月${d}日 ${formatHM(date)}`
}

export function formatHM(date) {
  const h = String(date.getHours()).padStart(2, '0')
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

export function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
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
