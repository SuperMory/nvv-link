import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig(({ mode }) => {
  const isWeb = mode === 'web'
  return {
    plugins: [vue()],
    base: './',
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    },
    define: {
      __APP_MODE__: JSON.stringify(mode),
      __IS_WEB_BUILD__: JSON.stringify(isWeb)
    },
    build: {
      outDir: isWeb ? 'dist-web' : 'dist',
      emptyOutDir: true,
      assetsInlineLimit: 4096
    },
    server: {
      port: 5173,
      strictPort: true
    }
  }
})
