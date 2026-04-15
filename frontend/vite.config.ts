/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: ['ailegalguru.xappy.io', 'adminlegalguru.xappy.io'],
    proxy: {
      '/api': 'http://localhost:8015',
      '/health': 'http://localhost:8015',
    },
  },
})
