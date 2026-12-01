import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, setUnauthorizedHandler, tokenStore } from '../api/client'
import { api } from '../api/endpoints'
import type { CurrentUser } from '../api/types'

type AuthStatus = 'loading' | 'signedOut' | 'signedIn'

interface AuthContextValue {
  status: AuthStatus
  user: CurrentUser | null
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => void
  /** True after the user chose "Sign out" (as opposed to a session that expired). */
  signedOutByUser: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  // With a stored token we first verify it with the API; without one, no wait.
  const [status, setStatus] = useState<AuthStatus>(tokenStore.access ? 'loading' : 'signedOut')

  const [signedOutByUser, setSignedOutByUser] = useState(false)

  const endSession = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setStatus('signedOut')
  }, [])

  // The user pressed "Sign out". The next person to sign in must not be sent
  // to the page the previous user was on (it may be forbidden for their role).
  const signOut = useCallback(() => {
    endSession()
    setSignedOutByUser(true)
  }, [endSession])

  // The API client calls this when a token cannot be refreshed any more.
  // The session expired, so after signing in again the user returns to where they were.
  useEffect(() => {
    setUnauthorizedHandler(endSession)
  }, [endSession])

  // Restore the session after a page reload.
  useEffect(() => {
    if (!tokenStore.access) return
    let cancelled = false

    api
      .me()
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus('signedIn')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        // A 401 already signed the user out via the handler above. For other
        // failures (server down) keep the tokens so a retry can still work.
        if (!(error instanceof ApiError && error.status === 401)) setStatus('signedOut')
      })

    return () => {
      cancelled = true
    }
  }, [])

  const signIn = useCallback(async (username: string, password: string) => {
    const tokens = await api.login(username, password)
    tokenStore.save(tokens)
    try {
      const me = await api.me()
      setUser(me)
      setSignedOutByUser(false)
      setStatus('signedIn')
    } catch (error) {
      tokenStore.clear()
      throw error
    }
  }, [])

  const value = useMemo(
    () => ({ status, user, signIn, signOut, signedOutByUser }),
    [status, user, signIn, signOut, signedOutByUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}