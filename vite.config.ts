import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', restoreMocks: true },
  build: {
    outDir: 'dist', emptyOutDir: true,
    rollupOptions: {
      input: {
        sidepanel: resolve(import.meta.dirname, 'index.html'),
        popup: resolve(import.meta.dirname, 'popup.html'),
        background: resolve(import.meta.dirname, 'src/background/service-worker.ts'),
        content: resolve(import.meta.dirname, 'src/content/content-script.ts'),
      },
      output: { entryFileNames: (chunk) => chunk.name === 'background' || chunk.name === 'content' ? '[name].js' : 'assets/[name]-[hash].js', chunkFileNames: 'assets/[name]-[hash].js', assetFileNames: 'assets/[name]-[hash][extname]' },
    },
  },
})
