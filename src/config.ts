// Replaced at build time by vite.config.ts (see `define`).
declare const __API_BASE_URL__: string

export const API_BASE_URL: string = __API_BASE_URL__.replace(/\/+$/, '')

// The brief requires cross-session changes to show up within 5 seconds.
// 3 s keeps a safe margin while staying cheap for a 25-cell grid.
export const POLL_INTERVAL_MS = 3000