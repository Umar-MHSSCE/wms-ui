import { API_BASE_URL } from '../config'

const ACCESS_KEY = 'wms.access'
const REFRESH_KEY = 'wms.refresh'

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable (private mode). The session then lasts
    // until reload, which is an acceptable degradation.
  }
}

/**
 * JWTs live in localStorage so a refresh keeps you signed in. Trade-off:
 * any XSS could read them. Documented in DESIGN.md; the app renders no
 * user-supplied HTML, and React escapes all text by default.
 */
export const tokenStore = {
  get access(): string | null {
    return readStorage(ACCESS_KEY)
  },
  get refresh(): string | null {
    return readStorage(REFRESH_KEY)
  },
  save(tokens: { access: string; refresh?: string }): void {
    writeStorage(ACCESS_KEY, tokens.access)
    if (tokens.refresh) writeStorage(REFRESH_KEY, tokens.refresh)
  },
  clear(): void {
    writeStorage(ACCESS_KEY, null)
    writeStorage(REFRESH_KEY, null)
  },
}

/** Field name -> message, for showing validation errors next to inputs. */
export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  status: number // 0 means the server could not be reached
  fieldErrors: FieldErrors

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

/** Turns a DRF error body ({detail} or {field: [msgs]}) into an ApiError. */
function toApiError(status: number, body: unknown): ApiError {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const data = body as Record<string, unknown>

    if (typeof data.detail === 'string') {
      return new ApiError(status, data.detail)
    }

    const fieldErrors: FieldErrors = {}
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value)) fieldErrors[key] = value.map(String).join(' ')
      else if (typeof value === 'string') fieldErrors[key] = value
    }
    if (Object.keys(fieldErrors).length > 0) {
      return new ApiError(
        status,
        fieldErrors.non_field_errors ?? 'Please fix the highlighted fields.',
        fieldErrors,
      )
    }
  }

  return new ApiError(
    status,
    status >= 500
      ? 'The server hit a problem. Try again in a moment.'
      : `Request failed (${status}).`,
  )
}

let onUnauthorized: () => void = () => {}

/** AuthContext registers this so an expired session sends the user to login. */
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler
}

// One refresh at a time: parallel polls that all hit 401 share the same call.
let refreshInFlight: Promise<boolean> | null = null

function refreshAccessToken(): Promise<boolean> {
  const refresh = tokenStore.refresh
  if (!refresh) return Promise.resolve(false)

  refreshInFlight ??= (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      })
      if (!response.ok) return false
      const data = (await response.json()) as { access: string; refresh?: string }
      tokenStore.save(data)
      return true
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Set false for endpoints that must not carry a token (login). */
  auth?: boolean
  signal?: AbortSignal
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options

  const send = (): Promise<Response> => {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const token = tokenStore.access
    if (auth && token) headers.Authorization = `Bearer ${token}`

    return fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  }

  let response: Response
  try {
    response = await send()
    // Expired access token: refresh once, then retry the original request.
    if (response.status === 401 && auth && (await refreshAccessToken())) {
      response = await send()
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  if (response.status === 401 && auth) {
    tokenStore.clear()
    onUnauthorized()
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!response.ok) throw toApiError(response.status, data)
  return data as T
}