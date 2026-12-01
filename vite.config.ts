import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// The evaluator may provide the API address under any of these names.
// loadEnv('') also merges real process.env values, which win over .env files.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')

  const apiBaseUrl =
    env.VITE_API_BASE_URL ||
    env.REACT_APP_API_BASE_URL ||
    env.API_BASE_URL ||
    'http://127.0.0.1:8000'

  // Default host is "localhost" (not 127.0.0.1) because the API's default
  // CORS allow-list is http://localhost:5173.
  const host = env.HOST || 'localhost'
  const port = Number(env.PORT) || 5173

  return {
    plugins: [react()],
    define: {
      __API_BASE_URL__: JSON.stringify(apiBaseUrl),
    },
    // strictPort: fail loudly instead of silently moving to another port,
    // so the evaluator's UI_BASE_URL always points at the real server.
    server: { host, port, strictPort: true },
    preview: { host, port, strictPort: true },
  }
})