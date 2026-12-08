import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // 127.0.0.1 y no localhost: en Windows localhost puede ir a ::1 (IPv6) y el backend escucha solo en IPv4
  const target = env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000'
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      // En desarrollo, /api y /ws se redirigen al backend
      proxy: {
        '/api': { target, changeOrigin: true },
        '/ws': { target, ws: true, changeOrigin: true },
      },
    },
    // `vite preview` detrás de Cloudflare Tunnel: acepta las URL del túnel (si no, Vite bloquea el host desconocido)
    preview: {
      allowedHosts: ['.trycloudflare.com'],
    },
  }
})
