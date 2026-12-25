import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { initThemeWatcher } from './utils/theme'
import { t, initLocaleSync } from './utils/i18n'

initThemeWatcher()
initLocaleSync()
const app = createApp(App)
app.config.globalProperties.$t = t
app.mount('#app')
