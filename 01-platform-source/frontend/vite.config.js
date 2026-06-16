import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3070',
        changeOrigin: true
      },
      '/outputs': {
        target: 'http://localhost:3070',
        changeOrigin: true
      },
      '/assets': {
        target: 'http://localhost:3070',
        changeOrigin: true
      }
    }
  }
})
