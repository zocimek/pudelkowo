import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    watch: { usePolling: true },
    fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] },
  },
})
