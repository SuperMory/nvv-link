const THEME_STORAGE_KEY = 'nvv_theme_mode'
let mediaQueryList = null
let currentMode = 'light'

export function normalizeThemeMode(mode) {
  return mode === 'dark' || mode === 'system' ? mode : 'light'
}

export function getStoredThemeMode() {
  try {
    if (typeof localStorage === 'undefined') return 'light'
    return normalizeThemeMode(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'light'
  }
}

export function resolveEffectiveTheme(mode = currentMode) {
  const normalized = normalizeThemeMode(mode)
  if (normalized === 'dark') return 'dark'
  if (normalized === 'light') return 'light'
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

export function applyThemeMode(mode, { persist = true } = {}) {
  const normalized = normalizeThemeMode(mode)
  currentMode = normalized
  if (persist) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, normalized)
      }
    } catch {
      // ignore
    }
  }
  if (typeof document !== 'undefined') {
    const effective = resolveEffectiveTheme(normalized)
    document.documentElement.classList.toggle('theme-dark', effective === 'dark')
    document.documentElement.dataset.theme = effective
    document.documentElement.dataset.themeMode = normalized
  }
}

export function initThemeWatcher() {
  const stored = getStoredThemeMode()
  applyThemeMode(stored, { persist: false })
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && !mediaQueryList) {
    mediaQueryList = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      if (currentMode === 'system') {
        applyThemeMode('system', { persist: false })
      }
    }
    if (typeof mediaQueryList.addEventListener === 'function') {
      mediaQueryList.addEventListener('change', onChange)
    } else if (typeof mediaQueryList.addListener === 'function') {
      mediaQueryList.addListener(onChange)
    }
  }
}
