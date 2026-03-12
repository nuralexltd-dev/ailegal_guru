import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5060,
    host: '0.0.0.0',
    allowedHosts: ['ailegalguru.xappy.io'],
    proxy: {
      '/api': 'http://localhost:8015',
      '/health': 'http://localhost:8015',
    },
  },
})
