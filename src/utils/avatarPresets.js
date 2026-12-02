// 30 distinct AI-crafted SVG avatar presets (100% offline, crisp at any resolution)

function svgToDataUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`
}

const RAW_AVATARS = [
  {
    id: 'preset-01',
    name: '极简商务蓝',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2F7CF6"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g1)"/><circle cx="50" cy="38" r="16" fill="#fff" opacity="0.95"/><path d="M22 86c0-15.5 12.5-26 28-26s28 10.5 28 26" fill="#fff" opacity="0.9"/></svg>`
  },
  {
    id: 'preset-02',
    name: '活力橘猫',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF3E0"/><polygon points="22,42 30,16 44,32" fill="#FB8C00"/><polygon points="78,42 70,16 56,32" fill="#FB8C00"/><circle cx="50" cy="56" r="28" fill="#FFA726"/><circle cx="40" cy="52" r="4" fill="#3E2723"/><circle cx="60" cy="52" r="4" fill="#3E2723"/><polygon points="50,58 46,63 54,63" fill="#E65100"/><path d="M42 68q8 6 16 0" stroke="#3E2723" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-03',
    name: '赛博霓虹',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#311042"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g3)"/><polygon points="50,16 82,36 82,68 50,86 18,68 18,36" fill="none" stroke="#00F5D4" stroke-width="3.5"/><rect x="30" y="42" width="40" height="12" rx="6" fill="#F72585"/><circle cx="40" cy="48" r="3" fill="#fff"/><circle cx="60" cy="48" r="3" fill="#fff"/></svg>`
  },
  {
    id: 'preset-04',
    name: '森林小鹿',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E8F5E9"/><path d="M35 34 L26 16 M32 24 L22 24 M65 34 L74 16 M68 24 L78 24" stroke="#6D4C41" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="56" r="24" fill="#A1887F"/><ellipse cx="50" cy="64" rx="14" ry="10" fill="#EFEBE9"/><circle cx="41" cy="52" r="3.5" fill="#263238"/><circle cx="59" cy="52" r="3.5" fill="#263238"/><circle cx="50" cy="61" r="3.5" fill="#3E2723"/></svg>`
  },
  {
    id: 'preset-05',
    name: '极光几何',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g5" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#06B6D4"/><stop offset="50%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#8B5CF6"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g5)"/><circle cx="50" cy="50" r="26" fill="#fff" opacity="0.2"/><polygon points="50,24 74,68 26,68" fill="#fff" opacity="0.88"/></svg>`
  },
  {
    id: 'preset-06',
    name: '星际宇航员',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E293B"/><circle cx="20" cy="22" r="2" fill="#FDE047"/><circle cx="80" cy="26" r="1.5" fill="#fff"/><circle cx="74" cy="78" r="2" fill="#38BDF8"/><circle cx="50" cy="52" r="28" fill="#F8FAFC"/><rect x="30" y="38" width="40" height="24" rx="12" fill="#0EA5E9"/><path d="M36 44 Q44 40 52 44" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-07',
    name: '像素机器人',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EDE9FE"/><rect x="47" y="14" width="6" height="12" fill="#7C3AED"/><circle cx="50" cy="14" r="5" fill="#F59E0B"/><rect x="24" y="26" width="52" height="46" rx="8" fill="#8B5CF6"/><rect x="34" y="40" width="10" height="10" rx="2" fill="#34D399"/><rect x="56" y="40" width="10" height="10" rx="2" fill="#34D399"/><rect x="36" y="58" width="28" height="6" rx="3" fill="#DDD6FE"/></svg>`
  },
  {
    id: 'preset-08',
    name: '青花瓷韵',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F0F7FF"/><circle cx="50" cy="50" r="34" fill="none" stroke="#1E40AF" stroke-width="4"/><circle cx="50" cy="50" r="24" fill="none" stroke="#3B82F6" stroke-width="2" stroke-dasharray="6 4"/><path d="M34 54 Q50 32 66 54 Q50 70 34 54Z" fill="#1D4ED8"/></svg>`
  },
  {
    id: 'preset-09',
    name: '樱花粉兔',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FCE7F3"/><ellipse cx="38" cy="30" rx="7" ry="18" fill="#F9A8D4"/><ellipse cx="62" cy="30" rx="7" ry="18" fill="#F9A8D4"/><circle cx="50" cy="60" r="24" fill="#FBCFE8"/><circle cx="42" cy="56" r="3" fill="#831843"/><circle cx="58" cy="56" r="3" fill="#831843"/><circle cx="50" cy="63" r="3" fill="#EC4899"/></svg>`
  },
  {
    id: 'preset-10',
    name: '星空猫头鹰',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#312E81"/><circle cx="50" cy="54" r="28" fill="#6366F1"/><circle cx="39" cy="48" r="10" fill="#fff"/><circle cx="61" cy="48" r="10" fill="#fff"/><circle cx="39" cy="48" r="4.5" fill="#1E1B4B"/><circle cx="61" cy="48" r="4.5" fill="#1E1B4B"/><polygon points="50,54 45,62 55,62" fill="#FBBF24"/></svg>`
  },
  {
    id: 'preset-11',
    name: '极客熊猫',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><circle cx="28" cy="30" r="10" fill="#1E293B"/><circle cx="72" cy="30" r="10" fill="#1E293B"/><circle cx="50" cy="54" r="26" fill="#fff"/><rect x="30" y="42" width="16" height="12" rx="4" fill="#1E293B"/><rect x="54" y="42" width="16" height="12" rx="4" fill="#1E293B"/><line x1="46" y1="48" x2="54" y2="48" stroke="#1E293B" stroke-width="3"/><circle cx="38" cy="48" r="2.5" fill="#38BDF8"/><circle cx="62" cy="48" r="2.5" fill="#38BDF8"/><polygon points="50,58 46,63 54,63" fill="#1E293B"/></svg>`
  },
  {
    id: 'preset-12',
    name: '深海蓝鲸',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#CCFBF1"/><path d="M22 58 C22 36 42 30 62 34 C76 37 82 48 80 62 C78 72 64 76 44 76 C28 76 22 68 22 58Z" fill="#0284C7"/><circle cx="38" cy="52" r="3" fill="#fff"/><path d="M52 32 Q50 20 42 18 M52 32 Q54 20 62 18" stroke="#38BDF8" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-13',
    name: '向日葵微笑',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF9C3"/><circle cx="50" cy="50" r="32" fill="#FACC15"/><circle cx="50" cy="50" r="20" fill="#B45309"/><circle cx="43" cy="46" r="2.8" fill="#fff"/><circle cx="57" cy="46" r="2.8" fill="#fff"/><path d="M42 56q8 7 16 0" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-14',
    name: '机甲先锋',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#18181B"/><polygon points="50,16 80,34 74,78 50,86 26,78 20,34" fill="#3F3F46"/><polygon points="28,44 72,44 64,56 36,56" fill="#EF4444"/><rect x="44" y="66" width="12" height="5" rx="2" fill="#A1A1AA"/></svg>`
  },
  {
    id: 'preset-15',
    name: '醇香咖啡',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EFEBE9"/><path d="M38 24 Q42 18 38 14 M50 24 Q54 18 50 14 M62 24 Q66 18 62 14" stroke="#8D6E63" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="26" y="34" width="42" height="40" rx="8" fill="#6D4C41"/><path d="M68 42 h8 a6 6 0 0 1 0 16 h-8" fill="none" stroke="#6D4C41" stroke-width="5"/></svg>`
  },
  {
    id: 'preset-16',
    name: '雪山日出',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g16" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F97316"/><stop offset="100%" stop-color="#FDE047"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g16)"/><circle cx="50" cy="42" r="14" fill="#FFFBEB"/><polygon points="12,84 50,36 88,84" fill="#334155"/><polygon points="38,51 50,36 62,51 54,48 50,53 46,48" fill="#fff"/></svg>`
  },
  {
    id: 'preset-17',
    name: '紫罗兰独角兽',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F3E8FF"/><polygon points="50,12 44,34 56,34" fill="#FBBF24"/><circle cx="50" cy="56" r="24" fill="#C084FC"/><ellipse cx="50" cy="64" rx="14" ry="9" fill="#F5D0FE"/><circle cx="42" cy="52" r="3" fill="#3B0764"/><circle cx="58" cy="52" r="3" fill="#3B0764"/></svg>`
  },
  {
    id: 'preset-18',
    name: '翠竹小蛙',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#DCFCE7"/><circle cx="34" cy="36" r="10" fill="#22C55E"/><circle cx="66" cy="36" r="10" fill="#22C55E"/><circle cx="34" cy="36" r="5" fill="#fff"/><circle cx="66" cy="36" r="5" fill="#fff"/><circle cx="34" cy="36" r="2.5" fill="#14532D"/><circle cx="66" cy="36" r="2.5" fill="#14532D"/><ellipse cx="50" cy="58" rx="28" ry="20" fill="#4ADE80"/><path d="M38 62q12 8 24 0" stroke="#14532D" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-19',
    name: '暗夜侠客',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#0F172A"/><path d="M24 34 L34 20 L44 32 H56 L66 20 L76 34 V68 C76 78 64 84 50 84 C36 84 24 78 24 68Z" fill="#334155"/><polygon points="32,48 44,52 34,56" fill="#F8FAFC"/><polygon points="68,48 56,52 66,56" fill="#F8FAFC"/></svg>`
  },
  {
    id: 'preset-20',
    name: '元气柴犬',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF3C7"/><polygon points="22,44 28,18 44,34" fill="#D97706"/><polygon points="78,44 72,18 56,34" fill="#D97706"/><circle cx="50" cy="56" r="26" fill="#F59E0B"/><ellipse cx="50" cy="64" rx="18" ry="14" fill="#FFFBEB"/><circle cx="40" cy="50" r="3.5" fill="#1F2937"/><circle cx="60" cy="50" r="3.5" fill="#1F2937"/><circle cx="50" cy="58" r="3.5" fill="#1F2937"/></svg>`
  },
  {
    id: 'preset-21',
    name: '电音耳机',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#111827"/><path d="M24 56 V48 A26 26 0 0 1 76 48 V56" fill="none" stroke="#EC4899" stroke-width="6" stroke-linecap="round"/><rect x="18" y="50" width="12" height="24" rx="6" fill="#06B6D4"/><rect x="70" y="50" width="12" height="24" rx="6" fill="#06B6D4"/></svg>`
  },
  {
    id: 'preset-22',
    name: '极地企鹅',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><ellipse cx="50" cy="56" rx="26" ry="30" fill="#1E293B"/><ellipse cx="50" cy="62" rx="18" ry="22" fill="#fff"/><circle cx="41" cy="44" r="3" fill="#fff"/><circle cx="59" cy="44" r="3" fill="#fff"/><polygon points="50,50 44,56 56,56" fill="#F97316"/></svg>`
  },
  {
    id: 'preset-23',
    name: '魔法学徒',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E1B4B"/><polygon points="50,16 74,64 26,64" fill="#6D28D9"/><ellipse cx="50" cy="66" rx="34" ry="8" fill="#7C3AED"/><circle cx="50" cy="44" r="5" fill="#FDE047"/></svg>`
  },
  {
    id: 'preset-24',
    name: '珊瑚海星',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFEFF"/><polygon points="50,16 59,38 82,40 64,55 70,78 50,65 30,78 36,55 18,40 41,38" fill="#FB7185"/><circle cx="44" cy="48" r="2.5" fill="#881337"/><circle cx="56" cy="48" r="2.5" fill="#881337"/></svg>`
  },
  {
    id: 'preset-25',
    name: '折纸千鹤',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF1F2"/><polygon points="50,68 20,34 46,44" fill="#F43F5E"/><polygon points="50,68 80,34 54,44" fill="#FB7185"/><polygon points="50,68 44,24 56,44" fill="#E11D48"/></svg>`
  },
  {
    id: 'preset-26',
    name: '蒸汽波夕阳',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g26" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4C1D95"/><stop offset="100%" stop-color="#DB2777"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g26)"/><circle cx="50" cy="52" r="24" fill="#FDE047"/><rect x="20" y="54" width="60" height="4" fill="#DB2777"/><rect x="20" y="62" width="60" height="4" fill="#DB2777"/></svg>`
  },
  {
    id: 'preset-27',
    name: '呆萌小狐狸',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFEDD5"/><polygon points="24,46 28,20 46,36" fill="#EA580C"/><polygon points="76,46 72,20 54,36" fill="#EA580C"/><polygon points="24,46 76,46 50,80" fill="#F97316"/><polygon points="34,54 66,54 50,80" fill="#FFF7ED"/><circle cx="41" cy="50" r="3" fill="#1F2937"/><circle cx="59" cy="50" r="3" fill="#1F2937"/><circle cx="50" cy="76" r="3.5" fill="#1F2937"/></svg>`
  },
  {
    id: 'preset-28',
    name: '极简建筑师',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F1F5F9"/><polygon points="50,20 78,74 22,74" fill="none" stroke="#0F172A" stroke-width="4" stroke-linejoin="round"/><line x1="50" y1="20" x2="50" y2="74" stroke="#2F7CF6" stroke-width="3"/><circle cx="50" cy="48" r="6" fill="#2F7CF6"/></svg>`
  },
  {
    id: 'preset-29',
    name: '火箭升空',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#0F172A"/><path d="M50 18 C62 32 62 56 56 68 H44 C38 56 38 32 50 18Z" fill="#F8FAFC"/><circle cx="50" cy="42" r="6" fill="#38BDF8"/><polygon points="44,68 56,68 50,84" fill="#F97316"/></svg>`
  },
  {
    id: 'preset-30',
    name: '翡翠印章',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFDF5"/><rect x="22" y="22" width="56" height="56" rx="10" fill="#059669"/><path d="M36 40 H64 M50 32 V68 M36 56 H64" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/></svg>`
  }
]

export const AVATAR_PRESETS = RAW_AVATARS.map((item) => ({
  id: item.id,
  name: item.name,
  url: svgToDataUri(item.svg)
}))

const PRESET_MAP = new Map(AVATAR_PRESETS.map((a) => [a.id, a.url]))

export function resolveAvatarUrl(avatar) {
  if (!avatar) return ''
  if (PRESET_MAP.has(avatar)) return PRESET_MAP.get(avatar)
  if (typeof avatar === 'string' && (avatar.startsWith('data:image/') || avatar.startsWith('http'))) {
    return avatar
  }
  return ''
}
