import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Só para testar o painel em outros aparelhos da rede local (HTTP); nunca no servidor.
// A API continua em 127.0.0.1: as chamadas passam por /api.
export default defineConfig({
  plugins: [react()],
  define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') },
  build: { outDir: 'node_modules/.rede', emptyOutDir: true },
  preview: {
    host: true,
    port: 5174,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:3300', rewrite: (p) => p.replace(/^\/api/, '') } },
  },
})
