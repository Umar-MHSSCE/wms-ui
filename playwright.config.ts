import { defineConfig, devices } from '@playwright/test'

// Local convenience: pick up uncommitted values (EVAL_* passwords, UI_BASE_URL)
// from .env. Variables already in the shell always win.
try {
  process.loadEnvFile('.env')
} catch {
  // No .env file: rely on the shell environment.
}

// The evaluator starts the UI and API itself, so there is deliberately no
// `webServer` block. Start both servers first, then run `npm test`.
const baseURL = process.env.UI_BASE_URL || process.env.BASE_URL || 'http://localhost:5173'

export default defineConfig({
  testDir: './e2e',
  // All tests share one 24-slot warehouse, so they run one at a time.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ['list'],
    // Full JSON report (passes and failures). The evaluator sets the path.
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'test-results/results.json' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})