import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `--mode portable` produce un único index.html que abre con doble clic, sin servidor.
export default defineConfig(({ mode }) => {
  const portable = mode === 'portable'
  return {
    plugins: [react(), ...(portable ? [viteSingleFile()] : [])],
    build: { outDir: portable ? 'dist-portable' : 'dist', chunkSizeWarningLimit: 4000, copyPublicDir: !portable },
    define: { global: 'globalThis' },
  }
})
