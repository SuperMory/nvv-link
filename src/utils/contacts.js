export function isNativeElinkUser(contact) {
  return Boolean(contact && contact.protocol !== 'ipmsg' && !String(contact.id || '').startsWith('ipmsg-'))
}

export function sortContactsByElinkAndAlpha(contacts = []) {
  return [...contacts].sort((a, b) => {
    const aElink = isNativeElinkUser(a)
    const bElink = isNativeElinkUser(b)
    if (aElink !== bElink) return aElink ? -1 : 1

    const aName = String(a?.name || '').trim()
    const bName = String(b?.name || '').trim()
    return aName.localeCompare(bName, 'zh-Hans-CN', { sensitivity: 'base', numeric: true })
  })
}
