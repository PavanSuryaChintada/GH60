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
    // jsdom renders of whole screens can pass 5s on a loaded 4-core laptop
    testTimeout: 20000,
    // the on-disk module cache goes stale on Windows after source edits ("failed to find the runner")
    fsModuleCache: false,
    // shortcut: forks and threads lost the runner on this Windows machine ("reading 'config'") after an
    // npm install; vmThreads runs the same 32 tests. Revisit if a test relies on cross-realm instanceof.
    pool: 'vmThreads',
  },
})
