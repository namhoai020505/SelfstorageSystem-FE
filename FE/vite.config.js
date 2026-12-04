import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  // read BROWSER from .env so the auto-open target is configurable, not hardcoded
  const env = loadEnv(mode, process.cwd(), '')
  if (env.BROWSER) process.env.BROWSER = env.BROWSER

  const port = Number(env.VITE_PORT || env.PORT) || 5173

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      target: 'esnext',
      chunkSizeWarningLimit: 1200,
    },
    server: {
      port,
      strictPort: false,
      host: true,
      open: false,
    },
    preview: {
      port,
      strictPort: false,
      host: true,
    },
  }
})
