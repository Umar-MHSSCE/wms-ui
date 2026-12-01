import { useCallback, useEffect, useRef, useState } from 'react'

export interface PollingState<T> {
  data: T | null
  /** Latest failure. The previous data stays in `data`, so screens can show a stale-data notice. */
  error: Error | null
  /** True only until the first response (or failure) arrives. */
  loading: boolean
  lastUpdated: Date | null
  /** Fetch now, replacing any request in flight. Call this after a write. */
  refresh: () => Promise<void>
}

/**
 * Fetches once, then again every `intervalMs`. Polling pauses while the tab is
 * hidden and catches up the moment it becomes visible. Ticks never overlap:
 * a slow response is awaited, not stacked.
 */
export function usePolling<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  intervalMs: number,
): PollingState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const fetcherRef = useRef(fetcher)
  const controllerRef = useRef<AbortController | null>(null)
  const inFlightRef = useRef(false)

  // Keep the newest fetcher without restarting the interval on every render.
  // Declared first so it runs before the polling effect below.
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  const run = useCallback(async (force: boolean) => {
    if (inFlightRef.current) {
      if (!force) return
      // A write just happened: drop the older request so its stale answer
      // cannot overwrite the fresh one.
      controllerRef.current?.abort()
    }

    const controller = new AbortController()
    controllerRef.current = controller
    inFlightRef.current = true

    try {
      const result = await fetcherRef.current(controller.signal)
      if (controller.signal.aborted) return
      setData(result)
      setError(null)
      setLastUpdated(new Date())
    } catch (caught) {
      if (controller.signal.aborted) return
      setError(caught instanceof Error ? caught : new Error('Request failed'))
    } finally {
      if (controllerRef.current === controller) inFlightRef.current = false
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void run(true)

    const timer = window.setInterval(() => {
      if (!document.hidden) void run(false)
    }, intervalMs)

    const onVisibilityChange = () => {
      if (!document.hidden) void run(false)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      controllerRef.current?.abort()
      controllerRef.current = null
      inFlightRef.current = false
    }
  }, [run, intervalMs])

  const refresh = useCallback(() => run(true), [run])

  return { data, error, loading, lastUpdated, refresh }
}