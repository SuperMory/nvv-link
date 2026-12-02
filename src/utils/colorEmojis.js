// Offline full-color SVG emoji renderer so Linux/UOS systems without color emoji fonts render vibrant emojis

export const EMOJI_LIST = [
  '😀', '😄', '😁', '😆', '😅', '😂', '🤣', '😊',
  '😇', '😉', '😍', '🥰', '😘', '😋', '😛', '🤔',
  '🤫', '🤭', '😶', '😏', '😒', '🙄', '😬', '😌',
  '😔', '😴', '😷', '🤒', '🤕', '🥳', '😎', '🤓',
  '😕', '😟', '🙁', '😮', '😯', '😲', '😳', '🥺',
  '😭', '😱', '😤', '😡', '👍', '👎', '👏', '🙌',
  '🤝', '🙏', '💪', '👌', '🎉', '🔥', '✨', '❤️',
  '💔', '💯', '☕', '🚀', '📌', '✅', '❌', '👀'
]

function makeFaceSvg({
  bg = '#FFD93D',
  eyes = 'normal',
  mouth = 'smile',
  blush = false,
  tears = false,
  glasses = '',
  hat = '',
  sweat = false,
  halo = false,
  mask = false,
  thermometer = false,
  bandage = false,
  finger = false,
  handCover = false,
  brow = ''
}) {
  let parts = `<circle cx="32" cy="34" r="24" fill="${bg}"/>`
  if (halo) {
    parts += `<ellipse cx="32" cy="10" rx="16" ry="4" fill="none" stroke="#38BDF8" stroke-width="3.5"/>`
  }
  if (hat === 'party') {
    parts += `<polygon points="18,16 32,2 42,18" fill="#EC4899"/><circle cx="32" cy="2" r="3" fill="#FACC15"/>`
  }
  if (bandage) {
    parts += `<path d="M12 22 Q32 14 52 22" stroke="#F8FAFC" stroke-width="7" fill="none"/><line x1="28" y1="15" x2="36" y2="21" stroke="#CBD5E1" stroke-width="1.5"/>`
  }
  if (blush) {
    parts += `<circle cx="18" cy="39" r="4" fill="#FB7185" opacity="0.55"/><circle cx="46" cy="39" r="4" fill="#FB7185" opacity="0.55"/>`
  }
  // Eyes
  if (eyes === 'normal') {
    parts += `<circle cx="23" cy="30" r="3.2" fill="#3E2723"/><circle cx="41" cy="30" r="3.2" fill="#3E2723"/>`
  } else if (eyes === 'happy') {
    parts += `<path d="M18 31 Q23 25 28 31" stroke="#3E2723" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M36 31 Q41 25 46 31" stroke="#3E2723" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
  } else if (eyes === 'squint') {
    parts += `<path d="M18 27 L27 31 L18 35" stroke="#3E2723" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M46 27 L37 31 L46 35" stroke="#3E2723" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
  } else if (eyes === 'wink') {
    parts += `<circle cx="23" cy="30" r="3.2" fill="#3E2723"/><path d="M36 31 Q41 26 46 31" stroke="#3E2723" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
  } else if (eyes === 'heart') {
    parts += `<path d="M23 34 C19 30 16 26 20 24 C22 23 23 25 23 25 C23 25 24 23 26 24 C30 26 27 30 23 34Z" fill="#EF4444"/><path d="M41 34 C37 30 34 26 38 24 C40 23 41 25 41 25 C41 25 42 23 44 24 C48 26 45 30 41 34Z" fill="#EF4444"/>`
  } else if (eyes === 'up') {
    parts += `<circle cx="23" cy="29" r="4.5" fill="#fff"/><circle cx="41" cy="29" r="4.5" fill="#fff"/><circle cx="23" cy="26.5" r="2.2" fill="#3E2723"/><circle cx="41" cy="26.5" r="2.2" fill="#3E2723"/>`
  } else if (eyes === 'wide') {
    parts += `<circle cx="23" cy="30" r="4.8" fill="#fff"/><circle cx="41" cy="30" r="4.8" fill="#fff"/><circle cx="23" cy="30" r="2.2" fill="#3E2723"/><circle cx="41" cy="30" r="2.2" fill="#3E2723"/>`
  } else if (eyes === 'closed') {
    parts += `<path d="M18 32 Q23 35 28 32" stroke="#3E2723" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M36 32 Q41 35 46 32" stroke="#3E2723" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
  } else if (eyes === 'plead') {
    parts += `<circle cx="23" cy="30" r="4.5" fill="#3E2723"/><circle cx="41" cy="30" r="4.5" fill="#3E2723"/><circle cx="21.5" cy="28.5" r="1.8" fill="#fff"/><circle cx="39.5" cy="28.5" r="1.8" fill="#fff"/>`
  }

  if (brow === 'angry') {
    parts += `<line x1="17" y1="22" x2="28" y2="26" stroke="#3E2723" stroke-width="2.8" stroke-linecap="round"/><line x1="47" y1="22" x2="36" y2="26" stroke="#3E2723" stroke-width="2.8" stroke-linecap="round"/>`
  } else if (brow === 'think') {
    parts += `<path d="M18 23 Q23 20 28 23" stroke="#3E2723" stroke-width="2.3" fill="none" stroke-linecap="round"/><line x1="36" y1="24" x2="46" y2="23" stroke="#3E2723" stroke-width="2.3" stroke-linecap="round"/>`
  }

  if (glasses === 'sunglasses') {
    parts += `<rect x="14" y="24" width="16" height="11" rx="3" fill="#1E293B"/><rect x="34" y="24" width="16" height="11" rx="3" fill="#1E293B"/><line x1="30" y1="28" x2="34" y2="28" stroke="#1E293B" stroke-width="3"/>`
  } else if (glasses === 'nerd') {
    parts += `<rect x="14" y="24" width="16" height="11" rx="3" fill="none" stroke="#1E293B" stroke-width="2.5"/><rect x="34" y="24" width="16" height="11" rx="3" fill="none" stroke="#1E293B" stroke-width="2.5"/><line x1="30" y1="29" x2="34" y2="29" stroke="#1E293B" stroke-width="2.5"/>`
  }

  if (tears) {
    parts += `<path d="M16 34 Q11 40 16 44 Q21 40 16 34Z" fill="#38BDF8"/><path d="M48 34 Q43 40 48 44 Q53 40 48 34Z" fill="#38BDF8"/>`
  }
  if (sweat) {
    parts += `<path d="M51 18 Q47 25 51 29 Q55 25 51 18Z" fill="#38BDF8"/>`
  }

  // Mouth
  if (mask) {
    parts += `<rect x="17" y="36" width="30" height="16" rx="5" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>`
  } else if (mouth === 'smile') {
    parts += `<path d="M22 41 Q32 49 42 41" stroke="#3E2723" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
  } else if (mouth === 'grin') {
    parts += `<path d="M19 39 Q32 54 45 39 Z" fill="#fff" stroke="#3E2723" stroke-width="2"/>`
  } else if (mouth === 'open') {
    parts += `<circle cx="32" cy="44" r="5.5" fill="#3E2723"/>`
  } else if (mouth === 'sad') {
    parts += `<path d="M23 47 Q32 40 41 47" stroke="#3E2723" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
  } else if (mouth === 'flat') {
    parts += `<line x1="24" y1="44" x2="40" y2="44" stroke="#3E2723" stroke-width="2.8" stroke-linecap="round"/>`
  } else if (mouth === 'tongue') {
    parts += `<path d="M22 41 Q32 48 42 41" stroke="#3E2723" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M28 44 v6 a4 4 0 0 0 8 0 v-6Z" fill="#FB7185"/>`
  } else if (mouth === 'smirk') {
    parts += `<path d="M24 44 Q35 45 43 40" stroke="#3E2723" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
  } else if (mouth === 'zipper') {
    parts += `<rect x="20" y="42" width="24" height="5" rx="2" fill="#fff" stroke="#3E2723" stroke-width="2"/>`
  }

  if (thermometer) {
    parts += `<line x1="36" y1="45" x2="50" y2="36" stroke="#F8FAFC" stroke-width="4" stroke-linecap="round"/><line x1="37" y1="44" x2="46" y2="38" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/>`
  }
  if (finger) {
    parts += `<rect x="29" y="42" width="6" height="16" rx="3" fill="#FDE047" stroke="#D97706" stroke-width="1.5"/>`
  }
  if (handCover) {
    parts += `<circle cx="32" cy="48" r="7" fill="#FBBF24" stroke="#D97706" stroke-width="1.5"/>`
  }

  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${parts}</svg>`)}`
}

function makeIconSvg(inner) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${inner}</svg>`)}`
}

export const COLOR_EMOJI_MAP = {
  '😀': makeFaceSvg({ mouth: 'grin' }),
  '😄': makeFaceSvg({ eyes: 'happy', mouth: 'grin' }),
  '😁': makeFaceSvg({ eyes: 'happy', mouth: 'zipper' }),
  '😆': makeFaceSvg({ eyes: 'squint', mouth: 'grin' }),
  '😅': makeFaceSvg({ eyes: 'happy', mouth: 'grin', sweat: true }),
  '😂': makeFaceSvg({ eyes: 'happy', mouth: 'grin', tears: true }),
  '🤣': makeFaceSvg({ eyes: 'squint', mouth: 'grin', tears: true }),
  '😊': makeFaceSvg({ eyes: 'happy', mouth: 'smile', blush: true }),
  '😇': makeFaceSvg({ eyes: 'happy', mouth: 'smile', halo: true }),
  '😉': makeFaceSvg({ eyes: 'wink', mouth: 'smile' }),
  '😍': makeFaceSvg({ eyes: 'heart', mouth: 'grin' }),
  '🥰': makeFaceSvg({ eyes: 'happy', mouth: 'smile', blush: true }),
  '😘': makeFaceSvg({ eyes: 'wink', mouth: 'open', blush: true }),
  '😋': makeFaceSvg({ eyes: 'happy', mouth: 'tongue' }),
  '😛': makeFaceSvg({ eyes: 'normal', mouth: 'tongue' }),
  '🤔': makeFaceSvg({ brow: 'think', mouth: 'flat', finger: true }),
  '🤫': makeFaceSvg({ eyes: 'normal', mouth: 'open', finger: true }),
  '🤭': makeFaceSvg({ eyes: 'happy', blush: true, handCover: true }),
  '😶': makeFaceSvg({ eyes: 'normal', mouth: 'none' }),
  '😏': makeFaceSvg({ eyes: 'normal', mouth: 'smirk' }),
  '😒': makeFaceSvg({ eyes: 'closed', mouth: 'flat' }),
  '🙄': makeFaceSvg({ eyes: 'up', mouth: 'flat' }),
  '😬': makeFaceSvg({ eyes: 'normal', mouth: 'zipper' }),
  '😌': makeFaceSvg({ eyes: 'closed', mouth: 'smile' }),
  '😔': makeFaceSvg({ eyes: 'closed', mouth: 'sad' }),
  '😴': makeFaceSvg({ bg: '#FCD34D', eyes: 'closed', mouth: 'open' }),
  '😷': makeFaceSvg({ eyes: 'closed', mask: true }),
  '🤒': makeFaceSvg({ bg: '#FCA5A5', eyes: 'normal', mouth: 'sad', thermometer: true }),
  '🤕': makeFaceSvg({ eyes: 'normal', mouth: 'sad', bandage: true }),
  '🥳': makeFaceSvg({ eyes: 'happy', mouth: 'open', hat: 'party' }),
  '😎': makeFaceSvg({ glasses: 'sunglasses', mouth: 'smile' }),
  '🤓': makeFaceSvg({ glasses: 'nerd', mouth: 'grin' }),
  '😕': makeFaceSvg({ eyes: 'normal', mouth: 'smirk' }),
  '😟': makeFaceSvg({ eyes: 'normal', mouth: 'sad', brow: 'think' }),
  '🙁': makeFaceSvg({ eyes: 'normal', mouth: 'sad' }),
  '😮': makeFaceSvg({ eyes: 'normal', mouth: 'open' }),
  '😯': makeFaceSvg({ eyes: 'wide', mouth: 'open' }),
  '😲': makeFaceSvg({ eyes: 'wide', mouth: 'grin' }),
  '😳': makeFaceSvg({ eyes: 'wide', mouth: 'flat', blush: true }),
  '🥺': makeFaceSvg({ eyes: 'plead', mouth: 'sad' }),
  '😭': makeFaceSvg({ eyes: 'closed', mouth: 'open', tears: true }),
  '😱': makeFaceSvg({ bg: '#93C5FD', eyes: 'wide', mouth: 'open' }),
  '😤': makeFaceSvg({ brow: 'angry', eyes: 'closed', mouth: 'sad' }),
  '😡': makeFaceSvg({ bg: '#EF4444', brow: 'angry', eyes: 'normal', mouth: 'sad' }),
  '👍': makeIconSvg(`<rect x="14" y="28" width="12" height="24" rx="3" fill="#3B82F6"/><path d="M26 30 L34 14 Q38 12 40 16 L38 26 H50 Q54 26 53 31 L49 48 Q48 52 43 52 H26 Z" fill="#FBBF24"/>`),
  '👎': makeIconSvg(`<rect x="14" y="12" width="12" height="24" rx="3" fill="#3B82F6"/><path d="M26 34 L34 50 Q38 52 40 48 L38 38 H50 Q54 38 53 33 L49 16 Q48 12 43 12 H26 Z" fill="#FBBF24"/>`),
  '👏': makeIconSvg(`<circle cx="26" cy="36" r="14" fill="#FBBF24"/><circle cx="38" cy="30" r="14" fill="#FCD34D"/><path d="M16 14 L22 20 M48 12 L42 18 M32 8 V16" stroke="#F97316" stroke-width="3" stroke-linecap="round"/>`),
  '🙌': makeIconSvg(`<rect x="12" y="20" width="14" height="30" rx="7" fill="#FBBF24"/><rect x="38" y="20" width="14" height="30" rx="7" fill="#FBBF24"/><path d="M28 10 L32 16 L36 10" stroke="#F97316" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  '🤝': makeIconSvg(`<rect x="10" y="24" width="22" height="16" rx="6" transform="rotate(-15 21 32)" fill="#FBBF24"/><rect x="32" y="24" width="22" height="16" rx="6" transform="rotate(15 43 32)" fill="#F59E0B"/>`),
  '🙏': makeIconSvg(`<polygon points="32,12 18,48 32,48" fill="#FBBF24"/><polygon points="32,12 46,48 32,48" fill="#F59E0B"/><path d="M14 16 L20 20 M50 16 L44 20 M32 6 V11" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round"/>`),
  '💪': makeIconSvg(`<path d="M18 46 Q14 26 28 24 Q34 24 34 32 Q44 26 50 36 Q52 46 40 50 H22 Z" fill="#FBBF24"/><circle cx="28" cy="20" r="6" fill="#F59E0B"/>`),
  '👌': makeIconSvg(`<circle cx="28" cy="40" r="13" fill="#FBBF24"/><circle cx="26" cy="38" r="6" fill="#fff"/><rect x="34" y="14" width="6" height="22" rx="3" fill="#FBBF24"/><rect x="41" y="18" width="6" height="20" rx="3" fill="#FBBF24"/>`),
  '🎉': makeIconSvg(`<polygon points="14,50 26,18 46,38" fill="#F43F5E"/><circle cx="44" cy="18" r="4" fill="#FACC15"/><circle cx="52" cy="28" r="3" fill="#3B82F6"/><circle cx="34" cy="12" r="3" fill="#10B981"/>`),
  '🔥': makeIconSvg(`<path d="M34 8 C46 22 52 34 48 46 C45 54 38 56 32 56 C22 56 16 48 16 38 C16 28 24 22 26 16 C28 22 32 24 32 24 C32 24 30 14 34 8Z" fill="#F97316"/><path d="M32 28 C38 34 40 40 38 46 C36 50 34 52 30 52 C26 52 24 48 24 42 C24 36 28 32 32 28Z" fill="#FACC15"/>`),
  '✨': makeIconSvg(`<polygon points="34,10 39,25 54,30 39,35 34,50 29,35 14,30 29,25" fill="#FACC15"/><polygon points="18,12 20,17 25,19 20,21 18,26 16,21 11,19 16,17" fill="#FBBF24"/>`),
  '❤️': makeIconSvg(`<path d="M32 54 C18 44 10 34 10 23 C10 15 16 10 23 10 C28 10 31 13 32 16 C33 13 36 10 41 10 C48 10 54 15 54 23 C54 34 46 44 32 54Z" fill="#EF4444"/>`),
  '💔': makeIconSvg(`<path d="M32 54 C18 44 10 34 10 23 C10 15 16 10 23 10 C28 10 31 13 32 16 C33 13 36 10 41 10 C48 10 54 15 54 23 C54 34 46 44 32 54Z" fill="#EF4444"/><polyline points="32,16 27,27 35,34 29,46" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`),
  '💯': makeIconSvg(`<text x="32" y="42" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="26" font-weight="900" fill="#EF4444">100</text><line x1="12" y1="48" x2="52" y2="48" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/><line x1="16" y1="54" x2="48" y2="54" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>`),
  '☕': makeIconSvg(`<rect x="16" y="24" width="28" height="26" rx="6" fill="#78350F"/><path d="M44 28 h5 a5 5 0 0 1 0 12 h-5" fill="none" stroke="#78350F" stroke-width="4"/><path d="M24 18 Q27 12 24 8 M34 18 Q37 12 34 8" stroke="#9CA3AF" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
  '🚀': makeIconSvg(`<path d="M32 8 C42 18 42 36 38 46 H26 C22 36 22 18 32 8Z" fill="#3B82F6"/><circle cx="32" cy="26" r="5" fill="#E0F2FE"/><polygon points="26,46 38,46 32,58" fill="#F97316"/>`),
  '📌': makeIconSvg(`<circle cx="32" cy="20" r="10" fill="#EF4444"/><rect x="29" y="28" width="6" height="14" fill="#DC2626"/><polygon points="30,42 34,42 32,56" fill="#94A3B8"/>`),
  '✅': makeIconSvg(`<rect x="10" y="10" width="44" height="44" rx="10" fill="#22C55E"/><polyline points="20,33 29,42 45,22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`),
  '❌': makeIconSvg(`<line x1="16" y1="16" x2="48" y2="48" stroke="#EF4444" stroke-width="7" stroke-linecap="round"/><line x1="48" y1="16" x2="16" y2="48" stroke="#EF4444" stroke-width="7" stroke-linecap="round"/>`),
  '👀': makeIconSvg(`<ellipse cx="22" cy="32" rx="10" ry="14" fill="#fff" stroke="#CBD5E1" stroke-width="2"/><ellipse cx="42" cy="32" rx="10" ry="14" fill="#fff" stroke="#CBD5E1" stroke-width="2"/><circle cx="19" cy="34" r="5" fill="#1E293B"/><circle cx="39" cy="34" r="5" fill="#1E293B"/>`)
}

const EMOJI_REGEX = new RegExp(
  `(${Object.keys(COLOR_EMOJI_MAP)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})`,
  'g'
)

/**
 * Splits text into segments of { type: 'text' | 'emoji', value: string, src?: string }.
 */
export function splitTextWithColorEmojis(text) {
  const str = String(text || '')
  if (!str) return []
  const parts = str.split(EMOJI_REGEX)
  return parts
    .filter((p) => p.length > 0)
    .map((part) => {
      const src = COLOR_EMOJI_MAP[part]
      return src ? { type: 'emoji', value: part, src } : { type: 'text', value: part }
    })
}
