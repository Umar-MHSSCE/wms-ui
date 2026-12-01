import { createContext, useCallback, useContext, useState } from 'react'
import type { ReactNode, SyntheticEvent } from 'react'
import { Alert, Snackbar } from '@mui/material'

type Severity = 'success' | 'error' | 'warning' | 'info'
type Notify = (message: string, severity?: Severity) => void

interface Toast {
  id: number
  message: string
  severity: Severity
}

const NotifyContext = createContext<Notify | null>(null)

/** One toast at a time. Errors stay a little longer so they can be read. */
export function NotifyProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const [open, setOpen] = useState(false)

  const notify = useCallback<Notify>((message, severity = 'info') => {
    setToast({ id: Date.now(), message, severity })
    setOpen(true)
  }, [])

  const handleClose = (_event: SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') return
    setOpen(false)
  }

  return (
    <NotifyContext.Provider value={notify}>
      {children}
      <Snackbar
        key={toast?.id}
        open={open}
        autoHideDuration={toast?.severity === 'error' ? 8000 : 5000}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={toast?.severity ?? 'info'}
          variant="filled"
          onClose={() => setOpen(false)}
          sx={{ width: '100%' }}
        >
          {toast?.message}
        </Alert>
      </Snackbar>
    </NotifyContext.Provider>
  )
}

export function useNotify(): Notify {
  const notify = useContext(NotifyContext)
  if (!notify) throw new Error('useNotify must be used inside <NotifyProvider>')
  return notify
}