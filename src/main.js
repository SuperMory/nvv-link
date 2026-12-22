import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { initThemeWatcher } from './utils/theme'

initThemeWatcher()
createApp(App).mount('#app')
