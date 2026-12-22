// Offline full-color SVG emoji renderer + WeChat-compatible [/名称] shortcode dictionary
// Compatible with both Unicode emojis and WeChat-style tokens ([/微笑], [微笑])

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
  brow = '',
  dizzy = false,
  skull = false
}) {
  let parts = `<circle cx="32" cy="34" r="24" fill="${bg}"/>`
  if (halo) {
    parts += `<ellipse cx="32" cy="10" rx="16" ry="4" fill="none" stroke="#38BDF8" stroke-width="3.5"/>`
  }
  if (hat === 'party') {
    parts += `<polygon points="18,16 32,2 42,18" fill="#EC4899"/><circle cx="32" cy="2" r="3" fill="#FACC15"/>`
  } else if (hat === 'melon') {
    parts += `<path d="M10 42 Q32 58 54 42 Z" fill="#16A34A"/><path d="M13 42 Q32 54 51 42 Z" fill="#EF4444"/>`
  } else if (hat === 'doge') {
    parts += `<polygon points="10,22 18,6 26,18" fill="#D97706"/><polygon points="54,22 46,6 38,18" fill="#D97706"/>`
  }
  if (bandage) {
    parts += `<path d="M12 22 Q32 14 52 22" stroke="#F8FAFC" stroke-width="7" fill="none"/><line x1="28" y1="15" x2="36" y2="21" stroke="#CBD5E1" stroke-width="1.5"/>`
  }
  if (blush) {
    parts += `<circle cx="17" cy="39" r="4.2" fill="#FB7185" opacity="0.58"/><circle cx="47" cy="39" r="4.2" fill="#FB7185" opacity="0.58"/>`
  }
  if (dizzy) {
    parts += `<circle cx="23" cy="30" r="5" fill="none" stroke="#3E2723" stroke-width="2"/><circle cx="23" cy="30" r="1.8" fill="#3E2723"/><circle cx="41" cy="30" r="5" fill="none" stroke="#3E2723" stroke-width="2"/><circle cx="41" cy="30" r="1.8" fill="#3E2723"/>`
  } else if (skull) {
    parts += `<circle cx="23" cy="31" r="5.5" fill="#1E293B"/><circle cx="41" cy="31" r="5.5" fill="#1E293B"/><polygon points="32,37 29,43 35,43" fill="#1E293B"/>`
  } else if (eyes === 'normal') {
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
  } else if (eyes === 'side') {
    parts += `<circle cx="23" cy="29" r="4.2" fill="#fff"/><circle cx="41" cy="29" r="4.2" fill="#fff"/><circle cx="25" cy="29" r="2.1" fill="#3E2723"/><circle cx="43" cy="29" r="2.1" fill="#3E2723"/>`
  } else if (eyes === 'star') {
    parts += `<polygon points="23,23 25,28 30,28 26,31 27,36 23,33 19,36 20,31 16,28 21,28" fill="#EF4444"/><polygon points="41,23 43,28 48,28 44,31 45,36 41,33 37,36 38,31 34,28 39,28" fill="#EF4444"/>`
  }

  if (brow === 'angry') {
    parts += `<line x1="17" y1="22" x2="28" y2="26" stroke="#3E2723" stroke-width="2.8" stroke-linecap="round"/><line x1="47" y1="22" x2="36" y2="26" stroke="#3E2723" stroke-width="2.8" stroke-linecap="round"/>`
  } else if (brow === 'think') {
    parts += `<path d="M18 23 Q23 20 28 23" stroke="#3E2723" stroke-width="2.3" fill="none" stroke-linecap="round"/><line x1="36" y1="24" x2="46" y2="23" stroke="#3E2723" stroke-width="2.3" stroke-linecap="round"/>`
  } else if (brow === 'frown') {
    parts += `<path d="M17 25 Q23 22 27 25" stroke="#3E2723" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M37 25 Q41 22 47 25" stroke="#3E2723" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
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
  } else if (mouth === 'vomit') {
    parts += `<path d="M24 40 Q32 36 40 40" stroke="#3E2723" stroke-width="2.5" fill="none"/><path d="M24 41 Q20 56 26 60 H38 Q44 56 40 41 Z" fill="#22C55E"/>`
  } else if (mouth === 'kiss') {
    parts += `<path d="M28 41 C31 39 34 42 30 44 C34 45 31 48 28 46" stroke="#EF4444" stroke-width="2.8" fill="none" stroke-linecap="round"/><circle cx="48" cy="41" r="4" fill="#EF4444"/>`
  } else if (mouth === 'wavy') {
    parts += `<path d="M21 45 Q26 41 32 45 Q38 49 43 44" stroke="#3E2723" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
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

function makeBadgeEmoji(bg, text, textColor = '#FFFFFF', fontSize = 20) {
  return makeIconSvg(
    `<rect x="6" y="10" width="52" height="44" rx="12" fill="${bg}"/><text x="32" y="39" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="${fontSize}" font-weight="800" fill="${textColor}">${text}</text>`
  )
}

export const EMOJI_CATEGORIES = [
  { id: 'all', label: '全部' },
  { id: 'face', label: '人物表情' },
  { id: 'gesture', label: '手势互动' },
  { id: 'object', label: '生活符号' }
]

export const EMOJI_CATALOG = [
  // --- Faces (WeChat + Emoji-List People) ---
  { char: '🙂', label: '微笑', token: '[/微笑]', category: 'face', src: makeFaceSvg({ mouth: 'smile' }) },
  { char: '😀', label: '大笑', token: '[/大笑]', category: 'face', src: makeFaceSvg({ mouth: 'grin' }) },
  { char: '😄', label: '憨笑', token: '[/憨笑]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'grin' }) },
  { char: '😁', label: '呲牙', token: '[/呲牙]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'zipper' }) },
  { char: '😆', label: '调皮', token: '[/调皮]', category: 'face', src: makeFaceSvg({ eyes: 'squint', mouth: 'grin' }) },
  { char: '😅', label: '流汗', token: '[/流汗]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'grin', sweat: true }) },
  { char: '😂', label: '破涕为笑', token: '[/破涕为笑]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'grin', tears: true }) },
  { char: '🤣', label: '笑哭', token: '[/笑哭]', category: 'face', src: makeFaceSvg({ eyes: 'squint', mouth: 'grin', tears: true }) },
  { char: '😊', label: '愉快', token: '[/愉快]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'smile', blush: true }) },
  { char: '😇', label: '天使', token: '[/天使]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'smile', halo: true }) },
  { char: '😉', label: '眨眼', token: '[/眨眼]', category: 'face', src: makeFaceSvg({ eyes: 'wink', mouth: 'smile' }) },
  { char: '😍', label: '色', token: '[/色]', category: 'face', src: makeFaceSvg({ eyes: 'heart', mouth: 'grin' }) },
  { char: '🤩', label: '星星眼', token: '[/星星眼]', category: 'face', src: makeFaceSvg({ eyes: 'star', mouth: 'grin' }) },
  { char: '🥰', label: '害羞', token: '[/害羞]', category: 'face', src: makeFaceSvg({ eyes: 'closed', mouth: 'smile', blush: true }) },
  { char: '😘', label: '飞吻', token: '[/飞吻]', category: 'face', src: makeFaceSvg({ eyes: 'wink', mouth: 'kiss', blush: true }) },
  { char: '😗', label: '亲亲', token: '[/亲亲]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'kiss' }) },
  { char: '😋', label: '馋', token: '[/馋]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'tongue' }) },
  { char: '😛', label: '吐舌', token: '[/吐舌]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'tongue' }) },
  { char: '😜', label: '鬼脸', token: '[/鬼脸]', category: 'face', src: makeFaceSvg({ eyes: 'wink', mouth: 'tongue' }) },
  { char: '🤪', label: '滑稽', token: '[/滑稽]', category: 'face', src: makeFaceSvg({ eyes: 'side', mouth: 'smirk', blush: true }) },
  { char: '🤔', label: '思考', token: '[/思考]', category: 'face', src: makeFaceSvg({ brow: 'think', mouth: 'flat', finger: true }) },
  { char: '🤨', label: '疑问', token: '[/疑问]', category: 'face', src: makeFaceSvg({ brow: 'think', eyes: 'normal', mouth: 'wavy' }) },
  { char: '🤫', label: '嘘', token: '[/嘘]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'open', finger: true }) },
  { char: '🤭', label: '偷笑', token: '[/偷笑]', category: 'face', src: makeFaceSvg({ eyes: 'happy', blush: true, handCover: true }) },
  { char: '🫣', label: '捂脸', token: '[/捂脸]', category: 'face', src: makeFaceSvg({ eyes: 'squint', tears: true, handCover: true }) },
  { char: '🤐', label: '闭嘴', token: '[/闭嘴]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'zipper' }) },
  { char: '😶', label: '发呆', token: '[/发呆]', category: 'face', src: makeFaceSvg({ eyes: 'wide', mouth: 'none' }) },
  { char: '😏', label: '坏笑', token: '[/坏笑]', category: 'face', src: makeFaceSvg({ eyes: 'side', mouth: 'smirk' }) },
  { char: '😒', label: '鄙视', token: '[/鄙视]', category: 'face', src: makeFaceSvg({ eyes: 'side', mouth: 'flat', brow: 'frown' }) },
  { char: '🙄', label: '翻白眼', token: '[/翻白眼]', category: 'face', src: makeFaceSvg({ eyes: 'up', mouth: 'flat' }) },
  { char: '😬', label: '尴尬', token: '[/尴尬]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'zipper', sweat: true }) },
  { char: '😌', label: '悠闲', token: '[/悠闲]', category: 'face', src: makeFaceSvg({ eyes: 'closed', mouth: 'smile' }) },
  { char: '😔', label: '委屈', token: '[/委屈]', category: 'face', src: makeFaceSvg({ eyes: 'closed', mouth: 'sad' }) },
  { char: '😪', label: '困', token: '[/困]', category: 'face', src: makeFaceSvg({ eyes: 'closed', mouth: 'open', sweat: true }) },
  { char: '😴', label: '睡', token: '[/睡]', category: 'face', src: makeFaceSvg({ bg: '#FCD34D', eyes: 'closed', mouth: 'open' }) },
  { char: '😷', label: '口罩', token: '[/口罩]', category: 'face', src: makeFaceSvg({ eyes: 'closed', mask: true }) },
  { char: '🤒', label: '生病', token: '[/生病]', category: 'face', src: makeFaceSvg({ bg: '#FCA5A5', eyes: 'normal', mouth: 'sad', thermometer: true }) },
  { char: '🤕', label: '受伤', token: '[/受伤]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'sad', bandage: true }) },
  { char: '🤢', label: '吐', token: '[/吐]', category: 'face', src: makeFaceSvg({ bg: '#86EFAC', eyes: 'closed', mouth: 'vomit' }) },
  { char: '😵', label: '晕', token: '[/晕]', category: 'face', src: makeFaceSvg({ dizzy: true, mouth: 'wavy' }) },
  { char: '🥳', label: '派对', token: '[/派对]', category: 'face', src: makeFaceSvg({ eyes: 'happy', mouth: 'open', hat: 'party' }) },
  { char: '😎', label: '得意', token: '[/得意]', category: 'face', src: makeFaceSvg({ glasses: 'sunglasses', mouth: 'smile' }) },
  { char: '🤓', label: '机智', token: '[/机智]', category: 'face', src: makeFaceSvg({ glasses: 'nerd', mouth: 'grin' }) },
  { char: '🧐', label: '让我看看', token: '[/让我看看]', category: 'face', src: makeFaceSvg({ glasses: 'nerd', eyes: 'wide', mouth: 'flat' }) },
  { char: '😕', label: '撇嘴', token: '[/撇嘴]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'smirk' }) },
  { char: '😟', label: '难过', token: '[/难过]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'sad', brow: 'frown' }) },
  { char: '🙁', label: '衰', token: '[/衰]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'sad' }) },
  { char: '😮', label: '惊讶', token: '[/惊讶]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'open' }) },
  { char: '😯', label: '哇', token: '[/哇]', category: 'face', src: makeFaceSvg({ eyes: 'wide', mouth: 'open' }) },
  { char: '😲', label: '天啊', token: '[/天啊]', category: 'face', src: makeFaceSvg({ eyes: 'wide', mouth: 'grin' }) },
  { char: '😳', label: '囧', token: '[/囧]', category: 'face', src: makeFaceSvg({ eyes: 'wide', mouth: 'flat', blush: true }) },
  { char: '🥺', label: '可怜', token: '[/可怜]', category: 'face', src: makeFaceSvg({ eyes: 'plead', mouth: 'sad' }) },
  { char: '😢', label: '流泪', token: '[/流泪]', category: 'face', src: makeFaceSvg({ eyes: 'normal', mouth: 'sad', tears: true }) },
  { char: '😭', label: '大哭', token: '[/大哭]', category: 'face', src: makeFaceSvg({ eyes: 'closed', mouth: 'open', tears: true }) },
  { char: '😱', label: '惊恐', token: '[/惊恐]', category: 'face', src: makeFaceSvg({ bg: '#93C5FD', eyes: 'wide', mouth: 'open' }) },
  { char: '😫', label: '抓狂', token: '[/抓狂]', category: 'face', src: makeFaceSvg({ brow: 'angry', eyes: 'squint', mouth: 'open' }) },
  { char: '😤', label: '傲慢', token: '[/傲慢]', category: 'face', src: makeFaceSvg({ brow: 'angry', eyes: 'closed', mouth: 'sad' }) },
  { char: '😡', label: '发怒', token: '[/发怒]', category: 'face', src: makeFaceSvg({ bg: '#EF4444', brow: 'angry', eyes: 'normal', mouth: 'sad' }) },
  { char: '🤬', label: '咒骂', token: '[/咒骂]', category: 'face', src: makeFaceSvg({ bg: '#DC2626', brow: 'angry', mouth: 'zipper' }) },
  { char: '💀', label: '骷髅', token: '[/骷髅]', category: 'face', src: makeFaceSvg({ bg: '#E2E8F0', skull: true, mouth: 'zipper' }) },
  { char: '🐶', label: '旺柴', token: '[/旺柴]', category: 'face', src: makeFaceSvg({ bg: '#F59E0B', hat: 'doge', eyes: 'side', mouth: 'smile' }) },
  { char: '🍉', label: '吃瓜', token: '[/吃瓜]', category: 'face', src: makeFaceSvg({ eyes: 'happy', hat: 'melon', mouth: 'grin' }) },

  // --- Gestures & Expressions (Emoji-List People/Gestures) ---
  { char: '👍', label: '强', token: '[/强]', category: 'gesture', src: makeIconSvg(`<rect x="14" y="28" width="12" height="24" rx="3" fill="#3B82F6"/><path d="M26 30 L34 14 Q38 12 40 16 L38 26 H50 Q54 26 53 31 L49 48 Q48 52 43 52 H26 Z" fill="#FBBF24"/>`) },
  { char: '👎', label: '弱', token: '[/弱]', category: 'gesture', src: makeIconSvg(`<rect x="14" y="12" width="12" height="24" rx="3" fill="#3B82F6"/><path d="M26 34 L34 50 Q38 52 40 48 L38 38 H50 Q54 38 53 33 L49 16 Q48 12 43 12 H26 Z" fill="#FBBF24"/>`) },
  { char: '👏', label: '鼓掌', token: '[/鼓掌]', category: 'gesture', src: makeIconSvg(`<circle cx="26" cy="36" r="14" fill="#FBBF24"/><circle cx="38" cy="30" r="14" fill="#FCD34D"/><path d="M16 14 L22 20 M48 12 L42 18 M32 8 V16" stroke="#F97316" stroke-width="3" stroke-linecap="round"/>`) },
  { char: '🙌', label: '庆祝', token: '[/庆祝]', category: 'gesture', src: makeIconSvg(`<rect x="12" y="20" width="14" height="30" rx="7" fill="#FBBF24"/><rect x="38" y="20" width="14" height="30" rx="7" fill="#FBBF24"/><path d="M28 10 L32 16 L36 10" stroke="#F97316" stroke-width="3" fill="none" stroke-linecap="round"/>`) },
  { char: '🤝', label: '握手', token: '[/握手]', category: 'gesture', src: makeIconSvg(`<rect x="10" y="24" width="22" height="16" rx="6" transform="rotate(-15 21 32)" fill="#FBBF24"/><rect x="32" y="24" width="22" height="16" rx="6" transform="rotate(15 43 32)" fill="#F59E0B"/>`) },
  { char: '🙏', label: '合十', token: '[/合十]', category: 'gesture', src: makeIconSvg(`<polygon points="32,12 18,48 32,48" fill="#FBBF24"/><polygon points="32,12 46,48 32,48" fill="#F59E0B"/><path d="M14 16 L20 20 M50 16 L44 20 M32 6 V11" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round"/>`) },
  { char: '💪', label: '加油', token: '[/加油]', category: 'gesture', src: makeIconSvg(`<path d="M18 46 Q14 26 28 24 Q34 24 34 32 Q44 26 50 36 Q52 46 40 50 H22 Z" fill="#FBBF24"/><circle cx="28" cy="20" r="6" fill="#F59E0B"/>`) },
  { char: '👌', label: 'OK', token: '[/OK]', category: 'gesture', src: makeIconSvg(`<circle cx="28" cy="40" r="13" fill="#FBBF24"/><circle cx="26" cy="38" r="6" fill="#fff"/><rect x="34" y="14" width="6" height="22" rx="3" fill="#FBBF24"/><rect x="41" y="18" width="6" height="20" rx="3" fill="#FBBF24"/>`) },
  { char: '✌️', label: '胜利', token: '[/胜利]', category: 'gesture', src: makeIconSvg(`<rect x="20" y="12" width="7" height="26" rx="3.5" transform="rotate(-12 24 25)" fill="#FBBF24"/><rect x="34" y="12" width="7" height="26" rx="3.5" transform="rotate(12 38 25)" fill="#F59E0B"/><rect x="18" y="32" width="28" height="20" rx="9" fill="#FBBF24"/>`) },
  { char: '🤞', label: '比心', token: '[/比心]', category: 'gesture', src: makeIconSvg(`<rect x="20" y="24" width="24" height="26" rx="9" fill="#FBBF24"/><path d="M32 22 C28 18 24 14 27 12 C29 11 31 13 32 15 C33 13 35 11 37 12 C40 14 36 18 32 22Z" fill="#EF4444"/>`) },
  { char: '👊', label: '拳头', token: '[/拳头]', category: 'gesture', src: makeIconSvg(`<rect x="14" y="22" width="36" height="26" rx="10" fill="#FBBF24"/><line x1="23" y1="22" x2="23" y2="34" stroke="#D97706" stroke-width="2.5"/><line x1="32" y1="22" x2="32" y2="34" stroke="#D97706" stroke-width="2.5"/><line x1="41" y1="22" x2="41" y2="34" stroke="#D97706" stroke-width="2.5"/>`) },
  { char: '🫶', label: '抱拳', token: '[/抱拳]', category: 'gesture', src: makeIconSvg(`<circle cx="24" cy="34" r="12" fill="#FBBF24"/><circle cx="40" cy="34" r="12" fill="#F59E0B"/><path d="M24 26 H40 V42 H24 Z" fill="#FDE047" opacity="0.6"/>`) },
  { char: '👋', label: '再见', token: '[/再见]', category: 'gesture', src: makeIconSvg(`<ellipse cx="32" cy="36" rx="14" ry="18" transform="rotate(-15 32 36)" fill="#FBBF24"/><path d="M12 18 Q16 12 22 14 M46 16 Q52 20 50 28" stroke="#38BDF8" stroke-width="3" fill="none" stroke-linecap="round"/>`) },
  { char: '🫡', label: '收到', token: '[/收到]', category: 'gesture', src: makeBadgeEmoji('#07C160', '收到', '#FFFFFF', 18) },
  { char: '6️⃣', label: '666', token: '[/666]', category: 'gesture', src: makeBadgeEmoji('#2F7CF6', '666', '#FFFFFF', 18) },
  { char: '🆗', label: '好的', token: '[/好的]', category: 'gesture', src: makeBadgeEmoji('#10B981', '好的', '#FFFFFF', 18) },

  // --- Objects, Nature & Symbols (Emoji-List Nature/Objects/Symbols) ---
  { char: '❤️', label: '爱心', token: '[/爱心]', category: 'object', src: makeIconSvg(`<path d="M32 54 C18 44 10 34 10 23 C10 15 16 10 23 10 C28 10 31 13 32 16 C33 13 36 10 41 10 C48 10 54 15 54 23 C54 34 46 44 32 54Z" fill="#EF4444"/>`) },
  { char: '💔', label: '心碎', token: '[/心碎]', category: 'object', src: makeIconSvg(`<path d="M32 54 C18 44 10 34 10 23 C10 15 16 10 23 10 C28 10 31 13 32 16 C33 13 36 10 41 10 C48 10 54 15 54 23 C54 34 46 44 32 54Z" fill="#EF4444"/><polyline points="32,16 27,27 35,34 29,46" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`) },
  { char: '🌹', label: '玫瑰', token: '[/玫瑰]', category: 'object', src: makeIconSvg(`<rect x="30" y="32" width="4" height="24" fill="#16A34A"/><path d="M34 42 Q44 36 42 46 Q36 48 34 42Z" fill="#22C55E"/><circle cx="32" cy="22" r="12" fill="#EF4444"/><path d="M24 20 Q32 12 40 20 Q32 28 24 20Z" fill="#FB7185"/>`) },
  { char: '🥀', label: '凋谢', token: '[/凋谢]', category: 'object', src: makeIconSvg(`<path d="M32 54 V32 Q32 22 42 22" stroke="#16A34A" stroke-width="4" fill="none"/><circle cx="44" cy="26" r="8" fill="#E11D48"/>`) },
  { char: '🎉', label: '礼花', token: '[/礼花]', category: 'object', src: makeIconSvg(`<polygon points="14,50 26,18 46,38" fill="#F43F5E"/><circle cx="44" cy="18" r="4" fill="#FACC15"/><circle cx="52" cy="28" r="3" fill="#3B82F6"/><circle cx="34" cy="12" r="3" fill="#10B981"/>`) },
  { char: '🎂', label: '蛋糕', token: '[/蛋糕]', category: 'object', src: makeIconSvg(`<rect x="14" y="30" width="36" height="20" rx="4" fill="#FDE68A"/><rect x="14" y="30" width="36" height="8" rx="3" fill="#FB7185"/><rect x="30" y="18" width="4" height="12" fill="#38BDF8"/><circle cx="32" cy="14" r="3.5" fill="#F97316"/>`) },
  { char: '🎁', label: '礼物', token: '[/礼物]', category: 'object', src: makeIconSvg(`<rect x="14" y="24" width="36" height="28" rx="4" fill="#EF4444"/><rect x="29" y="24" width="6" height="28" fill="#FACC15"/><rect x="14" y="35" width="36" height="6" fill="#FACC15"/><circle cx="26" cy="19" r="5" fill="#FACC15"/><circle cx="38" cy="19" r="5" fill="#FACC15"/>`) },
  { char: '🧧', label: '红包', token: '[/红包]', category: 'object', src: makeIconSvg(`<rect x="16" y="10" width="32" height="44" rx="4" fill="#DC2626"/><path d="M16 22 Q32 32 48 22" fill="#EF4444"/><circle cx="32" cy="27" r="7" fill="#FACC15"/>`) },
  { char: '🏆', label: '奖杯', token: '[/奖杯]', category: 'object', src: makeIconSvg(`<path d="M20 14 H44 V28 Q44 38 32 38 Q20 38 20 28 Z" fill="#FACC15"/><rect x="29" y="38" width="6" height="10" fill="#F59E0B"/><rect x="22" y="48" width="20" height="6" rx="2" fill="#D97706"/>`) },
  { char: '🔥', label: '火', token: '[/火]', category: 'object', src: makeIconSvg(`<path d="M34 8 C46 22 52 34 48 46 C45 54 38 56 32 56 C22 56 16 48 16 38 C16 28 24 22 26 16 C28 22 32 24 32 24 C32 24 30 14 34 8Z" fill="#F97316"/><path d="M32 28 C38 34 40 40 38 46 C36 50 34 52 30 52 C26 52 24 48 24 42 C24 36 28 32 32 28Z" fill="#FACC15"/>`) },
  { char: '✨', label: '闪亮', token: '[/闪亮]', category: 'object', src: makeIconSvg(`<polygon points="34,10 39,25 54,30 39,35 34,50 29,35 14,30 29,25" fill="#FACC15"/><polygon points="18,12 20,17 25,19 20,21 18,26 16,21 11,19 16,17" fill="#FBBF24"/>`) },
  { char: '☀️', label: '太阳', token: '[/太阳]', category: 'object', src: makeIconSvg(`<circle cx="32" cy="32" r="14" fill="#FACC15"/><path d="M32 8V14M32 50V56M8 32H14M50 32H56M15 15L20 20M44 44L49 49M49 15L44 20M20 44L15 49" stroke="#F97316" stroke-width="3.5" stroke-linecap="round"/>`) },
  { char: '🌙', label: '月亮', token: '[/月亮]', category: 'object', src: makeIconSvg(`<path d="M40 12 A20 20 0 1 0 50 42 A15 15 0 1 1 40 12 Z" fill="#FACC15"/>`) },
  { char: '⚡', label: '闪电', token: '[/闪电]', category: 'object', src: makeIconSvg(`<polygon points="36,8 16,36 30,36 26,56 48,28 34,28" fill="#FACC15"/>`) },
  { char: '💣', label: '炸弹', token: '[/炸弹]', category: 'object', src: makeIconSvg(`<circle cx="30" cy="38" r="16" fill="#1E293B"/><path d="M38 24 Q44 14 50 16" stroke="#D97706" stroke-width="3" fill="none"/><circle cx="52" cy="16" r="4" fill="#EF4444"/>`) },
  { char: '💯', label: '100分', token: '[/100分]', category: 'object', src: makeIconSvg(`<text x="32" y="42" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="26" font-weight="900" fill="#EF4444">100</text><line x1="12" y1="48" x2="52" y2="48" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/><line x1="16" y1="54" x2="48" y2="54" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>`) },
  { char: '☕', label: '咖啡', token: '[/咖啡]', category: 'object', src: makeIconSvg(`<rect x="16" y="24" width="28" height="26" rx="6" fill="#78350F"/><path d="M44 28 h5 a5 5 0 0 1 0 12 h-5" fill="none" stroke="#78350F" stroke-width="4"/><path d="M24 18 Q27 12 24 8 M34 18 Q37 12 34 8" stroke="#9CA3AF" stroke-width="2.5" fill="none" stroke-linecap="round"/>`) },
  { char: '🍺', label: '啤酒', token: '[/啤酒]', category: 'object', src: makeIconSvg(`<rect x="18" y="20" width="24" height="32" rx="4" fill="#F59E0B"/><path d="M42 26 h5 a5 5 0 0 1 0 14 h-5" fill="none" stroke="#F59E0B" stroke-width="4"/><rect x="16" y="14" width="28" height="10" rx="5" fill="#F8FAFC"/>`) },
  { char: '🐷', label: '猪头', token: '[/猪头]', category: 'object', src: makeIconSvg(`<circle cx="32" cy="34" r="20" fill="#FDA4AF"/><ellipse cx="32" cy="38" rx="10" ry="7" fill="#FB7185"/><circle cx="28" cy="38" r="2" fill="#881337"/><circle cx="36" cy="38" r="2" fill="#881337"/><circle cx="23" cy="27" r="2.5" fill="#1E293B"/><circle cx="41" cy="27" r="2.5" fill="#1E293B"/>`) },
  { char: '💩', label: '便便', token: '[/便便]', category: 'object', src: makeIconSvg(`<path d="M16 50 Q14 40 24 38 Q18 30 28 26 Q28 16 34 12 Q38 20 40 26 Q48 30 42 38 Q50 40 48 50 Z" fill="#92400E"/><circle cx="26" cy="36" r="2.5" fill="#fff"/><circle cx="38" cy="36" r="2.5" fill="#fff"/>`) },
  { char: '🚀', label: '火箭', token: '[/火箭]', category: 'object', src: makeIconSvg(`<path d="M32 8 C42 18 42 36 38 46 H26 C22 36 22 18 32 8Z" fill="#3B82F6"/><circle cx="32" cy="26" r="5" fill="#E0F2FE"/><polygon points="26,46 38,46 32,58" fill="#F97316"/>`) },
  { char: '📌', label: '图钉', token: '[/图钉]', category: 'object', src: makeIconSvg(`<circle cx="32" cy="20" r="10" fill="#EF4444"/><rect x="29" y="28" width="6" height="14" fill="#DC2626"/><polygon points="30,42 34,42 32,56" fill="#94A3B8"/>`) },
  { char: '✅', label: '对勾', token: '[/对勾]', category: 'object', src: makeIconSvg(`<rect x="10" y="10" width="44" height="44" rx="10" fill="#22C55E"/><polyline points="20,33 29,42 45,22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`) },
  { char: '❌', label: '叉号', token: '[/叉号]', category: 'object', src: makeIconSvg(`<line x1="16" y1="16" x2="48" y2="48" stroke="#EF4444" stroke-width="7" stroke-linecap="round"/><line x1="48" y1="16" x2="16" y2="48" stroke="#EF4444" stroke-width="7" stroke-linecap="round"/>`) },
  { char: '👀', label: '围观', token: '[/围观]', category: 'object', src: makeIconSvg(`<ellipse cx="22" cy="32" rx="10" ry="14" fill="#fff" stroke="#CBD5E1" stroke-width="2"/><ellipse cx="42" cy="32" rx="10" ry="14" fill="#fff" stroke="#CBD5E1" stroke-width="2"/><circle cx="19" cy="34" r="5" fill="#1E293B"/><circle cx="39" cy="34" r="5" fill="#1E293B"/>`) },
  { char: '💡', label: '灵感', token: '[/灵感]', category: 'object', src: makeIconSvg(`<circle cx="32" cy="26" r="14" fill="#FACC15"/><rect x="26" y="40" width="12" height="10" rx="3" fill="#94A3B8"/>`) },
  { char: '🔔', label: '提醒', token: '[/提醒]', category: 'object', src: makeIconSvg(`<path d="M20 40 Q20 18 32 16 Q44 18 44 40 L48 46 H16 Z" fill="#FBBF24"/><circle cx="32" cy="50" r="4.5" fill="#D97706"/>`) },
  { char: '💻', label: '电脑', token: '[/电脑]', category: 'object', src: makeIconSvg(`<rect x="12" y="16" width="40" height="26" rx="3" fill="#1E293B"/><rect x="16" y="20" width="32" height="18" fill="#38BDF8"/><rect x="8" y="44" width="48" height="5" rx="2" fill="#94A3B8"/>`) },
  { char: '📁', label: '文件', token: '[/文件]', category: 'object', src: makeIconSvg(`<path d="M10 18 H26 L30 23 H54 V48 H10 Z" fill="#FBBF24"/>`) },
  { char: '🔒', label: '锁定', token: '[/锁定]', category: 'object', src: makeIconSvg(`<path d="M22 28 V20 A10 10 0 0 1 42 20 V28" stroke="#64748B" stroke-width="5" fill="none"/><rect x="16" y="28" width="32" height="24" rx="4" fill="#F59E0B"/>`) },
  { char: '🎵', label: '音乐', token: '[/音乐]', category: 'object', src: makeIconSvg(`<rect x="24" y="14" width="4" height="28" fill="#8B5CF6"/><rect x="44" y="10" width="4" height="28" fill="#8B5CF6"/><polygon points="24,14 48,10 48,18 24,22" fill="#8B5CF6"/><circle cx="21" cy="43" r="6" fill="#8B5CF6"/><circle cx="41" cy="39" r="6" fill="#8B5CF6"/>`) },
  { char: '⏰', label: '闹钟', token: '[/闹钟]', category: 'object', src: makeIconSvg(`<circle cx="32" cy="34" r="18" fill="#EF4444"/><circle cx="32" cy="34" r="13" fill="#FFFFFF"/><polyline points="32,25 32,34 39,34" stroke="#1E293B" stroke-width="2.5" fill="none" stroke-linecap="round"/>`) },
  { char: '🔍', label: '查找', token: '[/查找]', category: 'object', src: makeIconSvg(`<circle cx="27" cy="27" r="13" fill="#E0F2FE" stroke="#3B82F6" stroke-width="4"/><line x1="37" y1="37" x2="50" y2="50" stroke="#475569" stroke-width="5" stroke-linecap="round"/>`) }
]

export const EMOJI_LIST = EMOJI_CATALOG.map((e) => e.char)

export const COLOR_EMOJI_MAP = {}
export const EMOJI_CHAR_TO_TOKEN = {}
export const EMOJI_TOKEN_TO_ITEM = {}

for (const item of EMOJI_CATALOG) {
  COLOR_EMOJI_MAP[item.char] = item.src
  COLOR_EMOJI_MAP[item.token] = item.src
  COLOR_EMOJI_MAP[`[${item.label}]`] = item.src
  EMOJI_CHAR_TO_TOKEN[item.char] = item.token
  EMOJI_TOKEN_TO_ITEM[item.token] = item
  EMOJI_TOKEN_TO_ITEM[`[${item.label}]`] = item
}

const ALL_KEYS_SORTED = Object.keys(COLOR_EMOJI_MAP).sort((a, b) => b.length - a.length)

const EMOJI_REGEX = new RegExp(
  `(${ALL_KEYS_SORTED.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
  'g'
)

/**
 * Splits text into segments of { type: 'text' | 'emoji', value: string, src?: string, label?: string }.
 */
export function splitTextWithColorEmojis(text) {
  const str = String(text || '')
  if (!str) return []
  const parts = str.split(EMOJI_REGEX)
  return parts
    .filter((p) => p.length > 0)
    .map((part) => {
      const src = COLOR_EMOJI_MAP[part]
      if (!src) return { type: 'text', value: part }
      const item = EMOJI_TOKEN_TO_ITEM[part]
      return {
        type: 'emoji',
        value: part,
        label: item?.label || part,
        src
      }
    })
}

export function getEmojiAnimClass(labelOrToken = '') {
  const s = String(labelOrToken || '')
  if (/哭|泪|怒|晕|惊|吐|抓狂|衰|难过|委屈|吓|糗|尴尬|敲打|打脸|裂开/.test(s)) {
    return 'emoji-anim-shake'
  }
  if (/笑|喜|爱|赞|棒|鼓掌|庆祝|比心|烟花|玫瑰|666|给力|强|加油|干杯|耶|开心/.test(s)) {
    return 'emoji-anim-bounce'
  }
  if (/茶|咖啡|抱|握手|敬礼|OK|ok|收到|点头|晚安|睡|拜托|谢谢|玫瑰/.test(s)) {
    return 'emoji-anim-nod'
  }
  return 'emoji-anim-pop'
}

/**
 * Converts Unicode emoji characters to WeChat-style [/名称] text tokens for previews, notifications, and plain text peers.
 */
export function formatEmojiPreviewText(text) {
  const str = String(text || '')
  if (!str) return ''
  return str.replace(EMOJI_REGEX, (match) => EMOJI_CHAR_TO_TOKEN[match] || match)
}
