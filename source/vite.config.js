import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Two pages that share their code. Copy everything in dist/ to the root of the site.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 1500, assetsDir: 'app', rollupOptions: { input: ['index.html', 'workflows.html'] } },
})
