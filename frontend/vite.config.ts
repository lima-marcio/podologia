import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 8100,
    strictPort: true,
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:5080' },
  },
})
