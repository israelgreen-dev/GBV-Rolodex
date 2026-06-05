import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',

  build: {
    outDir: 'dist',
    sourcemap: false,           // no source maps in production build
    chunkSizeWarningLimit: 800, // suppress warning — xlsx is inherently large
  },

  server: {
    port: 5173,
    strictPort: true,           // fail fast if port is already in use
  },
})
