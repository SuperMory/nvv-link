export function isNativeElinkUser(contact) {
  return Boolean(contact && contact.protocol !== 'ipmsg' && !String(contact.id || '').startsWith('ipmsg-'))
}

const PINYIN_COLLATOR = new Intl.Collator('zh-Hans-CN', { sensitivity: 'base', numeric: true })
const PINYIN_LETTERS = 'ABCDEFGHJKLMNOPQRSTWXYZ'.split('')
const PINYIN_BOUNDS = '阿芭擦搭蛾发噶哈讥咔垃妈拿哦啪期然撒塌挖昔压匝'.split('')

export function getNameInitialLetter(name = '') {
  const first = String(name || '').trim()[0]
  if (!first) return '#'
  if (/[a-zA-Z]/.test(first)) return first.toUpperCase()
  if (/[\u4e00-\u9fa5]/.test(first)) {
    for (let i = PINYIN_BOUNDS.length - 1; i >= 0; i--) {
      if (PINYIN_COLLATOR.compare(first, PINYIN_BOUNDS[i]) >= 0) {
        return PINYIN_LETTERS[i]
      }
    }
  }
  return '#'
}

export function groupContactsByPinyinInitial(contacts = [], getDisplayName = null) {
  const resolveName = (c) => String((typeof getDisplayName === 'function' ? getDisplayName(c) : c?.name) || '').trim()
  const map = new Map()
  for (const c of contacts) {
    const letter = getNameInitialLetter(resolveName(c))
    if (!map.has(letter)) map.set(letter, [])
    map.get(letter).push(c)
  }
  const letters = Array.from(map.keys()).sort((a, b) => {
    if (a === '#') return 1
    if (b === '#') return -1
    return a.localeCompare(b)
  })
  return letters.map((letter) => {
    const items = map.get(letter).slice().sort((a, b) => {
      const aElink = isNativeElinkUser(a)
      const bElink = isNativeElinkUser(b)
      if (aElink !== bElink) return aElink ? -1 : 1
      return PINYIN_COLLATOR.compare(resolveName(a), resolveName(b))
    })
    return { letter, items }
  })
}

export function sortContactsByElinkAndAlpha(contacts = [], getDisplayName = null) {
  const resolveName = (c) => String((typeof getDisplayName === 'function' ? getDisplayName(c) : c?.name) || '').trim()
  return [...contacts].sort((a, b) => {
    const aElink = isNativeElinkUser(a)
    const bElink = isNativeElinkUser(b)
    if (aElink !== bElink) return aElink ? -1 : 1

    const aName = resolveName(a)
    const bName = resolveName(b)
    return aName.localeCompare(bName, 'zh-Hans-CN', { sensitivity: 'base', numeric: true })
  })
}
