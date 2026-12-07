import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Khi dev: request tới /api/* được chuyển sang Spring Boot, không cần cấu hình CORS
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
