import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // tailwindcss(): biên dịch @import 'tailwindcss' và @apply trong src/index.css
  plugins: [react(), tailwindcss()],
  server: {
    // Khi dev: request tới /api/* được chuyển sang Spring Boot, không cần cấu hình CORS
    proxy: {
      // 127.0.0.1 (không phải localhost): backend chỉ nghe IPv4 loopback (server.address), còn localhost trên Windows có thể ra ::1 trước
      '/api': 'http://127.0.0.1:8080',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
