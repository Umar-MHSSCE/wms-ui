import { expect, request as apiRequest } from '@playwright/test'
import type { Page } from '@playwright/test'

export const ROLES = ['admin', 'auditor', 'technician'] as const
export type RoleName = (typeof ROLES)[number]

const DEFAULT_USERNAMES: Record<RoleName, string> = {
  admin: 'demo_admin',
  auditor: 'demo_auditor',
  technician: 'demo_technician',
}

export const apiBaseUrl = (process.env.API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')

/** Two changes made in another session must show within five seconds (brief). */
export const LIVE_UPDATE_MS = 5000

export const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function usernameFor(role: RoleName): string {
  return process.env[`EVAL_${role.toUpperCase()}_USERNAME`] || DEFAULT_USERNAMES[role]
}

/** Demo credentials come from the environment, never from the repository. */
export function credentials(role: RoleName): { username: string; password: string } {
  const key = role.toUpperCase()
  const password = process.env[`EVAL_${key}_PASSWORD`]
  if (!password) {
    throw new Error(
      `EVAL_${key}_PASSWORD is not set. Export the three EVAL_*_PASSWORD values (the same ones used for "seed_demo") before running the tests. See README.`,
    )
  }
  return { username: usernameFor(role), password }
}

// ---------------------------------------------------------------- browser UI

export async function signInWith(page: Page, username: string, password: string): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible()
}

export async function signIn(page: Page, role: RoleName): Promise<void> {
  const { username, password } = credentials(role)
  await signInWith(page, username, password)
}

export async function signOut(page: Page): Promise<void> {
  // Sign out lives in the account menu in the header.
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
}

// ------------------------------------------------------------------ test data

export interface NewPallet {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
}

/** Unique per call, so repeated runs never collide with earlier data. */
export function newPallet(): NewPallet {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase()
  return {
    pallet_number: `E2E-${id}`,
    barcode: `E2E${id}`,
    product_name: `E2E Widgets ${id}`,
    quantity: 7,
  }
}

interface ApiLocation {
  code: string
  is_transfer_point: boolean
  occupied: boolean
  pallet: { pallet_number: string } | null
}

/**
 * Talks to the API directly (no browser). Used to prepare data quickly, to
 * assert that the database really changed, and to clean up after each test.
 */
export async function apiSession(role: RoleName) {
  const context = await apiRequest.newContext({ baseURL: apiBaseUrl })
  const login = await context.post('/api/auth/login/', { data: credentials(role) })
  if (!login.ok()) {
    await context.dispose()
    throw new Error(`API login as ${role} failed with status ${login.status()}. Is the API running at ${apiBaseUrl}?`)
  }
  const { access } = (await login.json()) as { access: string }
  const headers = { Authorization: `Bearer ${access}` }

  async function locations(): Promise<ApiLocation[]> {
    const response = await context.get('/api/locations/', { headers })
    expect(response.ok(), 'GET /api/locations/').toBeTruthy()
    return (await response.json()) as ApiLocation[]
  }

  async function unload(code: string): Promise<void> {
    const response = await context.post(`/api/locations/${code}/unload/`, { headers })
    // 409 means it was already empty, which is fine for cleanup.
    expect([200, 409]).toContain(response.status())
  }

  return {
    locations,
    unload,

    /** GET any JSON endpoint as this role. */
    async get<T>(path: string): Promise<T> {
      const response = await context.get(path, { headers })
      expect(response.ok(), `GET ${path} -> ${response.status()} ${await response.text()}`).toBeTruthy()
      return (await response.json()) as T
    },

    async firstFreeLocation(): Promise<string> {
      const free = (await locations()).find((l) => !l.is_transfer_point && !l.occupied)
      if (!free) throw new Error('The warehouse is full: free a storage location before running the tests.')
      return free.code
    },

    async load(pallet: NewPallet, location: string): Promise<void> {
      const response = await context.post('/api/pallets/load/', { headers, data: { ...pallet, location } })
      expect(response.status(), await response.text()).toBe(201)
    },

    /** Removes every pallet this suite created, and nothing else. */
    async cleanup(): Promise<void> {
      for (const location of await locations()) {
        if (location.pallet?.pallet_number.startsWith('E2E-')) await unload(location.code)
      }
    },

    async dispose(): Promise<void> {
      await context.dispose()
    },
  }
}

export type ApiSession = Awaited<ReturnType<typeof apiSession>>