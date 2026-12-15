/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // the offline snapshot and the method/limits docs live outside this app
  server: { fs: { allow: ['../..'] } },
  // maplibre and the offline snapshot are lazy chunks, loaded only when needed
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    environment: 'jsdom',
    css: false,
  },
})
