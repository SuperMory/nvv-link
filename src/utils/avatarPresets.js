// 88 distinct AI-crafted SVG avatar presets (100% offline, crisp at any resolution)

function svgToDataUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`
}

export const AVATAR_CATEGORIES = [
  { id: 'all', label: '全部' },
  { id: 'animal', label: '萌宠动物' },
  { id: 'character', label: '人物角色' },
  { id: 'tech', label: '科技赛博' },
  { id: 'nature', label: '自然风景' },
  { id: 'art', label: '艺术徽章' }
]

const RAW_AVATARS = [
  {
    id: 'preset-01',
    name: '极简商务蓝',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2F7CF6"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g1)"/><circle cx="50" cy="38" r="16" fill="#fff" opacity="0.95"/><path d="M22 86c0-15.5 12.5-26 28-26s28 10.5 28 26" fill="#fff" opacity="0.9"/></svg>`
  },
  {
    id: 'preset-02',
    name: '活力橘猫',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF3E0"/><polygon points="22,42 30,16 44,32" fill="#FB8C00"/><polygon points="78,42 70,16 56,32" fill="#FB8C00"/><circle cx="50" cy="56" r="28" fill="#FFA726"/><circle cx="40" cy="52" r="4" fill="#3E2723"/><circle cx="60" cy="52" r="4" fill="#3E2723"/><polygon points="50,58 46,63 54,63" fill="#E65100"/><path d="M42 68q8 6 16 0" stroke="#3E2723" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-03',
    name: '赛博霓虹',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#311042"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g3)"/><polygon points="50,16 82,36 82,68 50,86 18,68 18,36" fill="none" stroke="#00F5D4" stroke-width="3.5"/><rect x="30" y="42" width="40" height="12" rx="6" fill="#F72585"/><circle cx="40" cy="48" r="3" fill="#fff"/><circle cx="60" cy="48" r="3" fill="#fff"/></svg>`
  },
  {
    id: 'preset-04',
    name: '森林小鹿',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E8F5E9"/><path d="M35 34 L26 16 M32 24 L22 24 M65 34 L74 16 M68 24 L78 24" stroke="#6D4C41" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="56" r="24" fill="#A1887F"/><ellipse cx="50" cy="64" rx="14" ry="10" fill="#EFEBE9"/><circle cx="41" cy="52" r="3.5" fill="#263238"/><circle cx="59" cy="52" r="3.5" fill="#263238"/><circle cx="50" cy="61" r="3.5" fill="#3E2723"/></svg>`
  },
  {
    id: 'preset-05',
    name: '极光几何',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g5" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#06B6D4"/><stop offset="50%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#8B5CF6"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g5)"/><circle cx="50" cy="50" r="26" fill="#fff" opacity="0.2"/><polygon points="50,24 74,68 26,68" fill="#fff" opacity="0.88"/></svg>`
  },
  {
    id: 'preset-06',
    name: '星际宇航员',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E293B"/><circle cx="20" cy="22" r="2" fill="#FDE047"/><circle cx="80" cy="26" r="1.5" fill="#fff"/><circle cx="74" cy="78" r="2" fill="#38BDF8"/><circle cx="50" cy="52" r="28" fill="#F8FAFC"/><rect x="30" y="38" width="40" height="24" rx="12" fill="#0EA5E9"/><path d="M36 44 Q44 40 52 44" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-07',
    name: '像素机器人',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EDE9FE"/><rect x="47" y="14" width="6" height="12" fill="#7C3AED"/><circle cx="50" cy="14" r="5" fill="#F59E0B"/><rect x="24" y="26" width="52" height="46" rx="8" fill="#8B5CF6"/><rect x="34" y="40" width="10" height="10" rx="2" fill="#34D399"/><rect x="56" y="40" width="10" height="10" rx="2" fill="#34D399"/><rect x="36" y="58" width="28" height="6" rx="3" fill="#DDD6FE"/></svg>`
  },
  {
    id: 'preset-08',
    name: '青花瓷韵',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F0F7FF"/><circle cx="50" cy="50" r="34" fill="none" stroke="#1E40AF" stroke-width="4"/><circle cx="50" cy="50" r="24" fill="none" stroke="#3B82F6" stroke-width="2" stroke-dasharray="6 4"/><path d="M34 54 Q50 32 66 54 Q50 70 34 54Z" fill="#1D4ED8"/></svg>`
  },
  {
    id: 'preset-09',
    name: '樱花粉兔',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FCE7F3"/><ellipse cx="38" cy="30" rx="7" ry="18" fill="#F9A8D4"/><ellipse cx="62" cy="30" rx="7" ry="18" fill="#F9A8D4"/><circle cx="50" cy="60" r="24" fill="#FBCFE8"/><circle cx="42" cy="56" r="3" fill="#831843"/><circle cx="58" cy="56" r="3" fill="#831843"/><circle cx="50" cy="63" r="3" fill="#EC4899"/></svg>`
  },
  {
    id: 'preset-10',
    name: '星空猫头鹰',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#312E81"/><circle cx="50" cy="54" r="28" fill="#6366F1"/><circle cx="39" cy="48" r="10" fill="#fff"/><circle cx="61" cy="48" r="10" fill="#fff"/><circle cx="39" cy="48" r="4.5" fill="#1E1B4B"/><circle cx="61" cy="48" r="4.5" fill="#1E1B4B"/><polygon points="50,54 45,62 55,62" fill="#FBBF24"/></svg>`
  },
  {
    id: 'preset-11',
    name: '极客熊猫',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><circle cx="28" cy="30" r="10" fill="#1E293B"/><circle cx="72" cy="30" r="10" fill="#1E293B"/><circle cx="50" cy="54" r="26" fill="#fff"/><rect x="30" y="42" width="16" height="12" rx="4" fill="#1E293B"/><rect x="54" y="42" width="16" height="12" rx="4" fill="#1E293B"/><line x1="46" y1="48" x2="54" y2="48" stroke="#1E293B" stroke-width="3"/><circle cx="38" cy="48" r="2.5" fill="#38BDF8"/><circle cx="62" cy="48" r="2.5" fill="#38BDF8"/><polygon points="50,58 46,63 54,63" fill="#1E293B"/></svg>`
  },
  {
    id: 'preset-12',
    name: '深海蓝鲸',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#CCFBF1"/><path d="M22 58 C22 36 42 30 62 34 C76 37 82 48 80 62 C78 72 64 76 44 76 C28 76 22 68 22 58Z" fill="#0284C7"/><circle cx="38" cy="52" r="3" fill="#fff"/><path d="M52 32 Q50 20 42 18 M52 32 Q54 20 62 18" stroke="#38BDF8" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-13',
    name: '向日葵微笑',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF9C3"/><circle cx="50" cy="50" r="32" fill="#FACC15"/><circle cx="50" cy="50" r="20" fill="#B45309"/><circle cx="43" cy="46" r="2.8" fill="#fff"/><circle cx="57" cy="46" r="2.8" fill="#fff"/><path d="M42 56q8 7 16 0" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-14',
    name: '机甲先锋',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#18181B"/><polygon points="50,16 80,34 74,78 50,86 26,78 20,34" fill="#3F3F46"/><polygon points="28,44 72,44 64,56 36,56" fill="#EF4444"/><rect x="44" y="66" width="12" height="5" rx="2" fill="#A1A1AA"/></svg>`
  },
  {
    id: 'preset-15',
    name: '醇香咖啡',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EFEBE9"/><path d="M38 24 Q42 18 38 14 M50 24 Q54 18 50 14 M62 24 Q66 18 62 14" stroke="#8D6E63" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="26" y="34" width="42" height="40" rx="8" fill="#6D4C41"/><path d="M68 42 h8 a6 6 0 0 1 0 16 h-8" fill="none" stroke="#6D4C41" stroke-width="5"/></svg>`
  },
  {
    id: 'preset-16',
    name: '雪山日出',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g16" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F97316"/><stop offset="100%" stop-color="#FDE047"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g16)"/><circle cx="50" cy="42" r="14" fill="#FFFBEB"/><polygon points="12,84 50,36 88,84" fill="#334155"/><polygon points="38,51 50,36 62,51 54,48 50,53 46,48" fill="#fff"/></svg>`
  },
  {
    id: 'preset-17',
    name: '紫罗兰独角兽',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F3E8FF"/><polygon points="50,12 44,34 56,34" fill="#FBBF24"/><circle cx="50" cy="56" r="24" fill="#C084FC"/><ellipse cx="50" cy="64" rx="14" ry="9" fill="#F5D0FE"/><circle cx="42" cy="52" r="3" fill="#3B0764"/><circle cx="58" cy="52" r="3" fill="#3B0764"/></svg>`
  },
  {
    id: 'preset-18',
    name: '翠竹小蛙',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#DCFCE7"/><circle cx="34" cy="36" r="10" fill="#22C55E"/><circle cx="66" cy="36" r="10" fill="#22C55E"/><circle cx="34" cy="36" r="5" fill="#fff"/><circle cx="66" cy="36" r="5" fill="#fff"/><circle cx="34" cy="36" r="2.5" fill="#14532D"/><circle cx="66" cy="36" r="2.5" fill="#14532D"/><ellipse cx="50" cy="58" rx="28" ry="20" fill="#4ADE80"/><path d="M38 62q12 8 24 0" stroke="#14532D" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-19',
    name: '暗夜侠客',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#0F172A"/><path d="M24 34 L34 20 L44 32 H56 L66 20 L76 34 V68 C76 78 64 84 50 84 C36 84 24 78 24 68Z" fill="#334155"/><polygon points="32,48 44,52 34,56" fill="#F8FAFC"/><polygon points="68,48 56,52 66,56" fill="#F8FAFC"/></svg>`
  },
  {
    id: 'preset-20',
    name: '元气柴犬',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF3C7"/><polygon points="22,44 28,18 44,34" fill="#D97706"/><polygon points="78,44 72,18 56,34" fill="#D97706"/><circle cx="50" cy="56" r="26" fill="#F59E0B"/><ellipse cx="50" cy="64" rx="18" ry="14" fill="#FFFBEB"/><circle cx="40" cy="50" r="3.5" fill="#1F2937"/><circle cx="60" cy="50" r="3.5" fill="#1F2937"/><circle cx="50" cy="58" r="3.5" fill="#1F2937"/></svg>`
  },
  {
    id: 'preset-21',
    name: '电音耳机',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#111827"/><path d="M24 56 V48 A26 26 0 0 1 76 48 V56" fill="none" stroke="#EC4899" stroke-width="6" stroke-linecap="round"/><rect x="18" y="50" width="12" height="24" rx="6" fill="#06B6D4"/><rect x="70" y="50" width="12" height="24" rx="6" fill="#06B6D4"/></svg>`
  },
  {
    id: 'preset-22',
    name: '极地企鹅',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><ellipse cx="50" cy="56" rx="26" ry="30" fill="#1E293B"/><ellipse cx="50" cy="62" rx="18" ry="22" fill="#fff"/><circle cx="41" cy="44" r="3" fill="#fff"/><circle cx="59" cy="44" r="3" fill="#fff"/><polygon points="50,50 44,56 56,56" fill="#F97316"/></svg>`
  },
  {
    id: 'preset-23',
    name: '魔法学徒',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E1B4B"/><polygon points="50,16 74,64 26,64" fill="#6D28D9"/><ellipse cx="50" cy="66" rx="34" ry="8" fill="#7C3AED"/><circle cx="50" cy="44" r="5" fill="#FDE047"/></svg>`
  },
  {
    id: 'preset-24',
    name: '珊瑚海星',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFEFF"/><polygon points="50,16 59,38 82,40 64,55 70,78 50,65 30,78 36,55 18,40 41,38" fill="#FB7185"/><circle cx="44" cy="48" r="2.5" fill="#881337"/><circle cx="56" cy="48" r="2.5" fill="#881337"/></svg>`
  },
  {
    id: 'preset-25',
    name: '折纸千鹤',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF1F2"/><polygon points="50,68 20,34 46,44" fill="#F43F5E"/><polygon points="50,68 80,34 54,44" fill="#FB7185"/><polygon points="50,68 44,24 56,44" fill="#E11D48"/></svg>`
  },
  {
    id: 'preset-26',
    name: '蒸汽波夕阳',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g26" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4C1D95"/><stop offset="100%" stop-color="#DB2777"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g26)"/><circle cx="50" cy="52" r="24" fill="#FDE047"/><rect x="20" y="54" width="60" height="4" fill="#DB2777"/><rect x="20" y="62" width="60" height="4" fill="#DB2777"/></svg>`
  },
  {
    id: 'preset-27',
    name: '呆萌小狐狸',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFEDD5"/><polygon points="24,46 28,20 46,36" fill="#EA580C"/><polygon points="76,46 72,20 54,36" fill="#EA580C"/><polygon points="24,46 76,46 50,80" fill="#F97316"/><polygon points="34,54 66,54 50,80" fill="#FFF7ED"/><circle cx="41" cy="50" r="3" fill="#1F2937"/><circle cx="59" cy="50" r="3" fill="#1F2937"/><circle cx="50" cy="76" r="3.5" fill="#1F2937"/></svg>`
  },
  {
    id: 'preset-28',
    name: '极简建筑师',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F1F5F9"/><polygon points="50,20 78,74 22,74" fill="none" stroke="#0F172A" stroke-width="4" stroke-linejoin="round"/><line x1="50" y1="20" x2="50" y2="74" stroke="#2F7CF6" stroke-width="3"/><circle cx="50" cy="48" r="6" fill="#2F7CF6"/></svg>`
  },
  {
    id: 'preset-29',
    name: '火箭升空',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#0F172A"/><path d="M50 18 C62 32 62 56 56 68 H44 C38 56 38 32 50 18Z" fill="#F8FAFC"/><circle cx="50" cy="42" r="6" fill="#38BDF8"/><polygon points="44,68 56,68 50,84" fill="#F97316"/></svg>`
  },
  {
    id: 'preset-30',
    name: '翡翠印章',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFDF5"/><rect x="22" y="22" width="56" height="56" rx="10" fill="#059669"/><path d="M36 40 H64 M50 32 V68 M36 56 H64" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/></svg>`
  },

  // --- 58 New Distinct Avatars (preset-31 to preset-88) ---
  {
    id: 'preset-31',
    name: '澳洲树袋熊',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><circle cx="24" cy="46" r="14" fill="#94A3B8"/><circle cx="76" cy="46" r="14" fill="#94A3B8"/><circle cx="24" cy="46" r="7" fill="#E2E8F0"/><circle cx="76" cy="46" r="7" fill="#E2E8F0"/><circle cx="50" cy="54" r="24" fill="#CBD5E1"/><ellipse cx="50" cy="56" rx="6" ry="9" fill="#334155"/><circle cx="38" cy="48" r="3" fill="#0F172A"/><circle cx="62" cy="48" r="3" fill="#0F172A"/></svg>`
  },
  {
    id: 'preset-32',
    name: '二哈汪星人',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EEF2FF"/><polygon points="24,44 30,16 44,34" fill="#475569"/><polygon points="76,44 70,16 56,34" fill="#475569"/><circle cx="50" cy="56" r="26" fill="#64748B"/><path d="M32 58 Q50 38 68 58 Q68 82 50 82 Q32 82 32 58Z" fill="#fff"/><circle cx="40" cy="50" r="3.5" fill="#0284C7"/><circle cx="60" cy="50" r="3.5" fill="#0284C7"/><polygon points="50,60 45,65 55,65" fill="#1E293B"/></svg>`
  },
  {
    id: 'preset-33',
    name: '佛系水豚',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF3C7"/><ellipse cx="50" cy="60" rx="28" ry="22" fill="#A16207"/><circle cx="32" cy="40" r="6" fill="#854D0E"/><circle cx="68" cy="40" r="6" fill="#854D0E"/><circle cx="50" cy="30" r="9" fill="#F97316"/><path d="M48 21 L52 17" stroke="#15803D" stroke-width="2.5" stroke-linecap="round"/><line x1="36" y1="56" x2="44" y2="56" stroke="#422006" stroke-width="2.5" stroke-linecap="round"/><line x1="56" y1="56" x2="64" y2="56" stroke="#422006" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="50" cy="66" rx="8" ry="5" fill="#713F12"/></svg>`
  },
  {
    id: 'preset-34',
    name: '呆萌小浣熊',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F1F5F9"/><circle cx="28" cy="32" r="9" fill="#64748B"/><circle cx="72" cy="32" r="9" fill="#64748B"/><circle cx="50" cy="56" r="26" fill="#94A3B8"/><ellipse cx="38" cy="52" rx="10" ry="7" fill="#1E293B"/><ellipse cx="62" cy="52" rx="10" ry="7" fill="#1E293B"/><circle cx="38" cy="52" r="2.5" fill="#fff"/><circle cx="62" cy="52" r="2.5" fill="#fff"/><circle cx="50" cy="64" r="4" fill="#0F172A"/></svg>`
  },
  {
    id: 'preset-35',
    name: '软萌羊驼',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FCE7F3"/><ellipse cx="38" cy="24" rx="5" ry="14" fill="#FDE68A"/><ellipse cx="62" cy="24" rx="5" ry="14" fill="#FDE68A"/><circle cx="50" cy="56" r="24" fill="#FFFBEB"/><ellipse cx="50" cy="62" rx="12" ry="8" fill="#FDE68A"/><circle cx="41" cy="50" r="3" fill="#451A03"/><circle cx="59" cy="50" r="3" fill="#451A03"/><path d="M46 62 L50 66 L54 62" stroke="#451A03" stroke-width="2" fill="none"/></svg>`
  },
  {
    id: 'preset-36',
    name: '酷炫黑豹',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E1B4B"/><polygon points="24,42 30,20 44,34" fill="#312E81"/><polygon points="76,42 70,20 56,34" fill="#312E81"/><circle cx="50" cy="56" r="26" fill="#1E293B"/><polygon points="34,50 44,54 36,57" fill="#A855F7"/><polygon points="66,50 56,54 64,57" fill="#A855F7"/><polygon points="50,62 46,66 54,66" fill="#C084FC"/></svg>`
  },
  {
    id: 'preset-37',
    name: '幸运锦鲤',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFEFF"/><ellipse cx="52" cy="50" rx="26" ry="16" fill="#EF4444"/><polygon points="24,50 12,36 12,64" fill="#F97316"/><circle cx="66" cy="46" r="3" fill="#fff"/><circle cx="67" cy="46" r="1.5" fill="#0F172A"/><circle cx="48" cy="48" r="6" fill="#fff" opacity="0.85"/></svg>`
  },
  {
    id: 'preset-38',
    name: '慢悠绿龟',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFDF5"/><circle cx="50" cy="54" r="26" fill="#16A34A"/><circle cx="50" cy="54" r="16" fill="#22C55E" stroke="#14532D" stroke-width="2"/><circle cx="50" cy="24" r="10" fill="#4ADE80"/><circle cx="46" cy="22" r="2" fill="#14532D"/><circle cx="54" cy="22" r="2" fill="#14532D"/></svg>`
  },
  {
    id: 'preset-39',
    name: '火烈鸟',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF1F2"/><path d="M54 24 C66 24 68 42 54 50 C42 56 42 74 58 76" fill="none" stroke="#F43F5E" stroke-width="10" stroke-linecap="round"/><circle cx="52" cy="24" r="7" fill="#FB7185"/><polygon points="46,24 38,28 46,30" fill="#1F2937"/><circle cx="52" cy="23" r="1.5" fill="#fff"/></svg>`
  },
  {
    id: 'preset-40',
    name: '蜂蜜小熊',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF9C3"/><circle cx="28" cy="34" r="10" fill="#B45309"/><circle cx="72" cy="34" r="10" fill="#B45309"/><circle cx="50" cy="56" r="26" fill="#D97706"/><ellipse cx="50" cy="62" rx="12" ry="9" fill="#FDE68A"/><circle cx="40" cy="50" r="3" fill="#451A03"/><circle cx="60" cy="50" r="3" fill="#451A03"/><circle cx="50" cy="58" r="3.5" fill="#451A03"/></svg>`
  },
  {
    id: 'preset-41',
    name: '雪白刺猬',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F3E8FF"/><circle cx="50" cy="54" r="28" fill="#78716C"/><circle cx="50" cy="58" r="20" fill="#F5F5F4"/><circle cx="42" cy="54" r="3" fill="#1C1917"/><circle cx="58" cy="54" r="3" fill="#1C1917"/><circle cx="50" cy="62" r="3" fill="#F43F5E"/></svg>`
  },
  {
    id: 'preset-42',
    name: '闪电松鼠',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFEDD5"/><path d="M74 68 C88 52 86 24 68 24 C56 24 58 46 66 58Z" fill="#EA580C"/><circle cx="44" cy="56" r="20" fill="#F97316"/><polygon points="34,38 38,24 46,36" fill="#EA580C"/><circle cx="38" cy="52" r="3" fill="#1C1917"/><circle cx="50" cy="52" r="3" fill="#1C1917"/></svg>`
  },
  {
    id: 'preset-43',
    name: '泡泡章鱼',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0E7FF"/><circle cx="50" cy="46" r="22" fill="#EC4899"/><circle cx="32" cy="72" r="6" fill="#EC4899"/><circle cx="50" cy="74" r="6" fill="#EC4899"/><circle cx="68" cy="72" r="6" fill="#EC4899"/><circle cx="42" cy="46" r="3.5" fill="#fff"/><circle cx="58" cy="46" r="3.5" fill="#fff"/><circle cx="42" cy="46" r="1.5" fill="#1E1B4B"/><circle cx="58" cy="46" r="1.5" fill="#1E1B4B"/></svg>`
  },
  {
    id: 'preset-44',
    name: '蓝羽鹦鹉',
    category: 'animal',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F0FDF4"/><circle cx="50" cy="54" r="24" fill="#0EA5E9"/><circle cx="50" cy="56" r="15" fill="#F8FAFC"/><circle cx="42" cy="48" r="3" fill="#0F172A"/><circle cx="58" cy="48" r="3" fill="#0F172A"/><path d="M46 54 L54 54 L50 64Z" fill="#F59E0B"/></svg>`
  },
  {
    id: 'preset-45',
    name: '代码程序员',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EFF6FF"/><circle cx="50" cy="46" r="22" fill="#FDE68A"/><path d="M28 42 Q50 20 72 42" fill="#1E293B"/><rect x="32" y="42" width="14" height="10" rx="3" fill="none" stroke="#1E293B" stroke-width="2.5"/><rect x="54" y="42" width="14" height="10" rx="3" fill="none" stroke="#1E293B" stroke-width="2.5"/><line x1="46" y1="47" x2="54" y2="47" stroke="#1E293B" stroke-width="2"/><path d="M26 86 C26 70 74 70 74 86" fill="#2563EB"/></svg>`
  },
  {
    id: 'preset-46',
    name: '滑板潮少年',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF2F2"/><circle cx="50" cy="52" r="20" fill="#FED7AA"/><path d="M30 44 Q50 24 70 44 L78 44 L70 34 Q50 18 30 34Z" fill="#EF4444"/><circle cx="42" cy="52" r="2.5" fill="#1F2937"/><circle cx="58" cy="52" r="2.5" fill="#1F2937"/><path d="M44 60q6 4 12 0" stroke="#1F2937" stroke-width="2" fill="none"/></svg>`
  },
  {
    id: 'preset-47',
    name: '墨镜机长',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#0F172A"/><circle cx="50" cy="52" r="22" fill="#FCD34D"/><rect x="28" y="22" width="44" height="12" rx="4" fill="#1E3A8A"/><rect x="30" y="44" width="17" height="10" rx="4" fill="#0F172A"/><rect x="53" y="44" width="17" height="10" rx="4" fill="#0F172A"/><line x1="47" y1="48" x2="53" y2="48" stroke="#0F172A" stroke-width="2.5"/></svg>`
  },
  {
    id: 'preset-48',
    name: '五星大厨',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFFBEB"/><circle cx="50" cy="58" r="20" fill="#FED7AA"/><path d="M32 42 C24 28 38 18 50 22 C62 18 76 28 68 42Z" fill="#fff" stroke="#E5E7EB" stroke-width="2"/><circle cx="42" cy="56" r="2.5" fill="#1F2937"/><circle cx="58" cy="56" r="2.5" fill="#1F2937"/><path d="M40 66 Q45 62 50 66 Q55 62 60 66" stroke="#78350F" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-49',
    name: '侦探礼帽',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E7E5E4"/><circle cx="50" cy="58" r="20" fill="#D6D3D1"/><ellipse cx="50" cy="40" rx="32" ry="6" fill="#44403C"/><rect x="34" y="22" width="32" height="18" rx="4" fill="#57534E"/><rect x="34" y="34" width="32" height="4" fill="#D97706"/></svg>`
  },
  {
    id: 'preset-50',
    name: '贝雷帽画家',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FAF5FF"/><circle cx="50" cy="56" r="20" fill="#FDE68A"/><ellipse cx="46" cy="34" rx="24" ry="10" transform="rotate(-12 46 34)" fill="#9333EA"/><circle cx="42" cy="54" r="2.5" fill="#1F2937"/><circle cx="58" cy="54" r="2.5" fill="#1F2937"/><path d="M44 64q6 5 12 0" stroke="#9333EA" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-51',
    name: '疾风忍者',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#18181B"/><circle cx="50" cy="52" r="24" fill="#27272A"/><rect x="28" y="42" width="44" height="14" rx="4" fill="#FDE68A"/><rect x="26" y="32" width="48" height="8" fill="#DC2626"/><circle cx="41" cy="49" r="3" fill="#18181B"/><circle cx="59" cy="49" r="3" fill="#18181B"/></svg>`
  },
  {
    id: 'preset-52',
    name: '学士博士',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EFF6FF"/><circle cx="50" cy="56" r="20" fill="#FDE68A"/><polygon points="50,18 80,32 50,44 20,32" fill="#1E293B"/><line x1="76" y1="34" x2="76" y2="50" stroke="#F59E0B" stroke-width="2.5"/><circle cx="42" cy="56" r="2.5" fill="#1E293B"/><circle cx="58" cy="56" r="2.5" fill="#1E293B"/></svg>`
  },
  {
    id: 'preset-53',
    name: '甜心双马尾',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF1F2"/><circle cx="24" cy="56" r="10" fill="#F472B6"/><circle cx="76" cy="56" r="10" fill="#F472B6"/><circle cx="50" cy="52" r="22" fill="#FED7AA"/><path d="M28 46 Q50 26 72 46" fill="#F472B6"/><circle cx="42" cy="54" r="2.5" fill="#1F2937"/><circle cx="58" cy="54" r="2.5" fill="#1F2937"/><circle cx="37" cy="60" r="3" fill="#FB7185" opacity="0.6"/><circle cx="63" cy="60" r="3" fill="#FB7185" opacity="0.6"/></svg>`
  },
  {
    id: 'preset-54',
    name: '太阳镜酷哥',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFDF5"/><circle cx="50" cy="52" r="22" fill="#FBBF24"/><rect x="30" y="42" width="18" height="12" rx="2" fill="#111827"/><rect x="52" y="42" width="18" height="12" rx="2" fill="#111827"/><line x1="48" y1="46" x2="52" y2="46" stroke="#111827" stroke-width="3"/><path d="M42 64q8 5 16 0" stroke="#111827" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-55',
    name: '微笑天使',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EFF6FF"/><ellipse cx="50" cy="22" rx="18" ry="5" fill="none" stroke="#FBBF24" stroke-width="3.5"/><circle cx="50" cy="54" r="22" fill="#FDE047"/><circle cx="41" cy="50" r="3" fill="#422006"/><circle cx="59" cy="50" r="3" fill="#422006"/><path d="M40 60q10 8 20 0" stroke="#422006" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-56',
    name: '摇滚吉他手',
    category: 'character',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#311042"/><polygon points="28,36 42,20 50,32 58,20 72,36 66,68 34,68" fill="#EC4899"/><circle cx="50" cy="54" r="14" fill="#FDE68A"/><polygon points="38,50 48,54 38,56" fill="#111827"/><polygon points="62,50 52,54 62,56" fill="#111827"/></svg>`
  },
  {
    id: 'preset-57',
    name: '量子核心',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#090D16"/><ellipse cx="50" cy="50" rx="32" ry="12" transform="rotate(30 50 50)" fill="none" stroke="#38BDF8" stroke-width="3"/><ellipse cx="50" cy="50" rx="32" ry="12" transform="rotate(-30 50 50)" fill="none" stroke="#818CF8" stroke-width="3"/><circle cx="50" cy="50" r="8" fill="#22D3EE"/></svg>`
  },
  {
    id: 'preset-58',
    name: 'AI 智能芯片',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#0F172A"/><rect x="28" y="28" width="44" height="44" rx="6" fill="#1E293B" stroke="#10B981" stroke-width="3"/><rect x="38" y="38" width="24" height="24" rx="3" fill="#10B981"/><path d="M40 20 V28 M60 20 V28 M40 72 V80 M60 72 V80 M20 40 H28 M20 60 H28 M72 40 H80 M72 60 H80" stroke="#34D399" stroke-width="3" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-59',
    name: '复古掌机',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0E7FF"/><rect x="26" y="16" width="48" height="68" rx="8" fill="#6366F1"/><rect x="33" y="24" width="34" height="24" rx="3" fill="#A5F3FC"/><path d="M36 62 H46 M41 57 V67" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="62" cy="59" r="3.5" fill="#F43F5E"/><circle cx="55" cy="66" r="3.5" fill="#FBBF24"/></svg>`
  },
  {
    id: 'preset-60',
    name: '黑胶唱片',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF3C7"/><circle cx="50" cy="50" r="32" fill="#18181B"/><circle cx="50" cy="50" r="22" fill="none" stroke="#3F3F46" stroke-width="2"/><circle cx="50" cy="50" r="11" fill="#EF4444"/><circle cx="50" cy="50" r="3.5" fill="#fff"/></svg>`
  },
  {
    id: 'preset-61',
    name: '卫星雷达',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#020617"/><circle cx="50" cy="50" r="30" fill="none" stroke="#22C55E" stroke-width="2" opacity="0.4"/><circle cx="50" cy="50" r="18" fill="none" stroke="#22C55E" stroke-width="2" opacity="0.7"/><line x1="50" y1="50" x2="72" y2="28" stroke="#4ADE80" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="#4ADE80"/><circle cx="64" cy="38" r="3" fill="#FDE047"/></svg>`
  },
  {
    id: 'preset-62',
    name: '像素小幽灵',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E1B4B"/><path d="M26 76 V46 A24 24 0 0 1 74 46 V76 L64 68 L54 76 L46 68 L36 76Z" fill="#38BDF8"/><circle cx="40" cy="46" r="5" fill="#fff"/><circle cx="60" cy="46" r="5" fill="#fff"/><circle cx="42" cy="46" r="2.5" fill="#0F172A"/><circle cx="62" cy="46" r="2.5" fill="#0F172A"/></svg>`
  },
  {
    id: 'preset-63',
    name: '极客终端',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#0F172A"/><rect x="18" y="22" width="64" height="56" rx="8" fill="#1E293B" stroke="#475569" stroke-width="2"/><path d="M30 42 L42 50 L30 58" fill="none" stroke="#22C55E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><line x1="48" y1="58" x2="66" y2="58" stroke="#22C55E" stroke-width="4" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-64',
    name: '全息魔方',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#111827"/><polygon points="50,18 78,34 50,50 22,34" fill="#38BDF8"/><polygon points="22,34 50,50 50,82 22,66" fill="#0284C7"/><polygon points="78,34 50,50 50,82 78,66" fill="#818CF8"/></svg>`
  },
  {
    id: 'preset-65',
    name: '航拍无人机',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><line x1="28" y1="28" x2="72" y2="72" stroke="#334155" stroke-width="5"/><line x1="72" y1="28" x2="28" y2="72" stroke="#334155" stroke-width="5"/><circle cx="28" cy="28" r="10" fill="none" stroke="#0EA5E9" stroke-width="3"/><circle cx="72" cy="28" r="10" fill="none" stroke="#0EA5E9" stroke-width="3"/><circle cx="28" cy="72" r="10" fill="none" stroke="#0EA5E9" stroke-width="3"/><circle cx="72" cy="72" r="10" fill="none" stroke="#0EA5E9" stroke-width="3"/><rect x="40" y="40" width="20" height="20" rx="6" fill="#0F172A"/></svg>`
  },
  {
    id: 'preset-66',
    name: '磁带随身听',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FCE7F3"/><rect x="18" y="30" width="64" height="40" rx="6" fill="#334155"/><rect x="26" y="38" width="48" height="16" rx="3" fill="#F8FAFC"/><circle cx="38" cy="46" r="5" fill="#EC4899"/><circle cx="62" cy="46" r="5" fill="#EC4899"/><polygon points="32,70 68,70 64,62 36,62" fill="#1E293B"/></svg>`
  },
  {
    id: 'preset-67',
    name: '赛博面具',
    category: 'tech',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g67" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EC4899"/><stop offset="100%" stop-color="#8B5CF6"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="#0F172A"/><path d="M24 30 H76 L68 74 L50 84 L32 74Z" fill="url(#g67)"/><rect x="32" y="42" width="14" height="6" fill="#00F5D4"/><rect x="54" y="42" width="14" height="6" fill="#00F5D4"/></svg>`
  },
  {
    id: 'preset-68',
    name: '樱花富士山',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF1F2"/><circle cx="72" cy="28" r="10" fill="#FB7185"/><polygon points="14,82 44,38 56,38 86,82" fill="#3B82F6"/><polygon points="36,50 44,38 56,38 64,50 54,46 50,51 46,46" fill="#fff"/></svg>`
  },
  {
    id: 'preset-69',
    name: '热带椰林',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g69" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#BAE6FD"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g69)"/><circle cx="72" cy="28" r="10" fill="#FDE047"/><path d="M10 76 Q50 66 90 76 V100 H10Z" fill="#0284C7"/><path d="M46 74 Q42 50 50 38" stroke="#78350F" stroke-width="5" fill="none"/><path d="M50 38 Q30 32 24 44 M50 38 Q68 30 76 42 M50 38 Q36 22 48 20" stroke="#16A34A" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-70',
    name: '极夜极光',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#020617"/><path d="M16 44 Q38 20 58 40 T88 30" fill="none" stroke="#34D399" stroke-width="8" opacity="0.7" stroke-linecap="round"/><path d="M16 54 Q40 34 62 50 T88 42" fill="none" stroke="#38BDF8" stroke-width="6" opacity="0.6" stroke-linecap="round"/><polygon points="10,88 36,62 60,88" fill="#0F172A"/><polygon points="44,88 70,58 94,88" fill="#1E293B"/></svg>`
  },
  {
    id: 'preset-71',
    name: '沙漠仙人掌',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF3C7"/><rect x="43" y="24" width="14" height="56" rx="7" fill="#16A34A"/><path d="M43 52 H30 V38" fill="none" stroke="#16A34A" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M57 46 H70 V34" fill="none" stroke="#16A34A" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    id: 'preset-72',
    name: '月夜灯塔',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E293B"/><circle cx="28" cy="26" r="8" fill="#FDE047"/><polygon points="46,32 54,32 60,82 40,82" fill="#F8FAFC"/><rect x="44" y="26" width="12" height="8" fill="#EF4444"/><polygon points="56,30 88,20 88,42" fill="#FDE047" opacity="0.35"/></svg>`
  },
  {
    id: 'preset-73',
    name: '彩虹晴云',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><path d="M22 62 A28 28 0 0 1 78 62" fill="none" stroke="#EF4444" stroke-width="6"/><path d="M28 62 A22 22 0 0 1 72 62" fill="none" stroke="#FACC15" stroke-width="6"/><path d="M34 62 A16 16 0 0 1 66 62" fill="none" stroke="#3B82F6" stroke-width="6"/><circle cx="32" cy="66" r="10" fill="#fff"/><circle cx="48" cy="64" r="12" fill="#fff"/><circle cx="64" cy="66" r="10" fill="#fff"/></svg>`
  },
  {
    id: 'preset-74',
    name: '秋日枫叶',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF7ED"/><polygon points="50,16 58,36 78,34 64,50 74,66 54,62 50,82 46,62 26,66 36,50 22,34 42,36" fill="#EA580C"/></svg>`
  },
  {
    id: 'preset-75',
    name: '浮世浪花',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EFF6FF"/><circle cx="72" cy="28" r="10" fill="#F97316"/><path d="M16 74 Q36 32 62 48 Q46 50 50 62 Q70 52 84 74 V86 H16Z" fill="#1D4ED8"/></svg>`
  },
  {
    id: 'preset-76',
    name: '森林露营',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E293B"/><circle cx="74" cy="26" r="7" fill="#FDE047"/><polygon points="20,78 50,30 80,78" fill="#F59E0B"/><polygon points="42,78 50,52 58,78" fill="#451A03"/></svg>`
  },
  {
    id: 'preset-77',
    name: '银河星云',
    category: 'nature',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g77" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#A855F7"/><stop offset="60%" stop-color="#312E81"/><stop offset="100%" stop-color="#020617"/></radialGradient></defs><rect width="100" height="100" rx="16" fill="url(#g77)"/><circle cx="50" cy="50" r="14" fill="#FDE047" opacity="0.9"/><circle cx="26" cy="30" r="2" fill="#fff"/><circle cx="76" cy="26" r="2.5" fill="#38BDF8"/><circle cx="74" cy="72" r="2" fill="#fff"/></svg>`
  },
  {
    id: 'preset-78',
    name: '莫兰迪波浪',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#F5F5F4"/><path d="M0 50 Q25 30 50 50 T100 50 V100 H0Z" fill="#94A3B8"/><path d="M0 68 Q25 48 50 68 T100 68 V100 H0Z" fill="#64748B"/><circle cx="32" cy="30" r="10" fill="#E11D48" opacity="0.8"/></svg>`
  },
  {
    id: 'preset-79',
    name: '孟菲斯拼贴',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FEF08A"/><circle cx="36" cy="40" r="16" fill="#EC4899"/><polygon points="48,74 78,34 80,76" fill="#3B82F6"/><rect x="24" y="64" width="32" height="10" rx="5" fill="#10B981"/></svg>`
  },
  {
    id: 'preset-80',
    name: '黄金罗盘',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#1E293B"/><circle cx="50" cy="50" r="30" fill="none" stroke="#FBBF24" stroke-width="4"/><polygon points="50,24 58,50 50,50" fill="#EF4444"/><polygon points="50,76 42,50 50,50" fill="#F8FAFC"/><circle cx="50" cy="50" r="4" fill="#FBBF24"/></svg>`
  },
  {
    id: 'preset-81',
    name: '幸运四叶草',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFDF5"/><circle cx="38" cy="38" r="14" fill="#22C55E"/><circle cx="62" cy="38" r="14" fill="#22C55E"/><circle cx="38" cy="62" r="14" fill="#16A34A"/><circle cx="62" cy="62" r="14" fill="#16A34A"/><path d="M50 62 Q52 78 62 84" stroke="#15803D" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`
  },
  {
    id: 'preset-82',
    name: '闪电能量',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#312E81"/><polygon points="54,14 26,54 48,54 44,86 74,46 52,46" fill="#FACC15"/></svg>`
  },
  {
    id: 'preset-83',
    name: '王者皇冠',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFFBEB"/><polygon points="20,70 24,34 40,50 50,26 60,50 76,34 80,70" fill="#F59E0B"/><circle cx="24" cy="30" r="4" fill="#EF4444"/><circle cx="50" cy="22" r="4.5" fill="#EF4444"/><circle cx="76" cy="30" r="4" fill="#EF4444"/></svg>`
  },
  {
    id: 'preset-84',
    name: '冠军奖杯',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#EFF6FF"/><path d="M32 24 H68 V46 A18 18 0 0 1 32 46Z" fill="#FBBF24"/><rect x="46" y="62" width="8" height="14" fill="#D97706"/><rect x="36" y="76" width="28" height="6" rx="2" fill="#B45309"/></svg>`
  },
  {
    id: 'preset-85',
    name: '水晶棱镜',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g85" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#C084FC"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="#0F172A"/><polygon points="50,14 80,50 50,86 20,50" fill="url(#g85)"/><polygon points="50,14 80,50 50,50" fill="#fff" opacity="0.25"/></svg>`
  },
  {
    id: 'preset-86',
    name: '热气球旅行',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#E0F2FE"/><circle cx="50" cy="40" r="24" fill="#F43F5E"/><ellipse cx="50" cy="40" rx="10" ry="24" fill="#FBBF24"/><rect x="43" y="70" width="14" height="12" rx="2" fill="#78350F"/><line x1="42" y1="62" x2="45" y2="70" stroke="#451A03" stroke-width="2"/><line x1="58" y1="62" x2="55" y2="70" stroke="#451A03" stroke-width="2"/></svg>`
  },
  {
    id: 'preset-87',
    name: '抹茶拿铁',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#ECFDF5"/><circle cx="50" cy="52" r="28" fill="#fff" stroke="#D1FAE5" stroke-width="4"/><circle cx="50" cy="52" r="20" fill="#10B981"/><path d="M50 40 C58 46 58 56 50 62 C42 56 42 46 50 40Z" fill="#fff"/></svg>`
  },
  {
    id: 'preset-88',
    name: '草莓甜点',
    category: 'art',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="16" fill="#FFF1F2"/><rect x="24" y="48" width="52" height="30" rx="6" fill="#FDE68A"/><rect x="24" y="48" width="52" height="10" rx="4" fill="#FB7185"/><circle cx="50" cy="36" r="10" fill="#E11D48"/><polygon points="44,26 50,20 56,26" fill="#16A34A"/></svg>`
  }
]

export const AVATAR_PRESETS = RAW_AVATARS.map((item) => ({
  id: item.id,
  name: item.name,
  category: item.category || 'art',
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
