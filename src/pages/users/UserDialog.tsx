import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { ApiError } from '../../api/client'
import type { FieldErrors } from '../../api/client'
import { api } from '../../api/endpoints'
import type { ManagedUser } from '../../api/types'
import { glass } from '../../theme'

type AssignableRole = 'auditor' | 'technician'

interface UserDialogProps {
  /** null = create a new user, otherwise edit this one. */
  user: ManagedUser | null
  onClose: () => void
  onSaved: (message: string) => void
}

// Same rules as the API's UserSerializer: 12-128 characters, no whitespace.
function passwordProblem(password: string): string | null {
  if (password.length < 12) return 'Use at least 12 characters.'
  if (password.length > 128) return 'Use at most 128 characters.'
  if (/\s/.test(password)) return 'Password must not contain spaces.'
  return null
}

// On phones the dialog is full-screen but starts below the sticky header, so the nav bar stays visible.
const HEADER_OFFSET = 56

const dialogPaper = {
  sx: { ...glass.light, background: 'rgba(255,255,255,0.94)', borderRadius: '24px' },
}

export default function UserDialog({ user, onClose, onSaved }: UserDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const creating = user === null
  // Admin accounts keep their role; only their password can be reset.
  const roleEditable = creating || user.role !== 'admin'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<AssignableRole>(
    user && user.role !== 'admin' ? user.role : 'technician',
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function clearError(name: string) {
    setFieldErrors((current) => {
      if (!current[name]) return current
      const copy = { ...current }
      delete copy[name]
      return copy
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const errors: FieldErrors = {}
    if (creating && !username.trim()) errors.username = 'Enter a username.'
    if (creating || password) {
      const problem = passwordProblem(password)
      if (problem) errors.password = problem
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setFormError('Please fix the highlighted fields.')
      return
    }

    setSubmitting(true)
    setFormError(null)
    try {
      if (creating) {
        const created = await api.users.create({ username: username.trim(), password, role })
        onSaved(`User ${created.username} created.`)
      } else {
        const changes: { role?: AssignableRole; password?: string } = {}
        if (roleEditable && role !== user.role) changes.role = role
        if (password) changes.password = password
        if (Object.keys(changes).length === 0) {
          onClose()
          return
        }
        await api.users.update(user.id, changes)
        onSaved(`User ${user.username} updated.`)
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors)
        setFormError(error.message)
      } else {
        setFormError('Something went wrong. Try again.')
      }
      setSubmitting(false)
    }
  }

  const title = creating ? 'Add user' : `Edit ${user.username}`

  return (
    <Dialog
      open
      onClose={() => {
        if (!submitting) onClose()
      }}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      sx={fullScreen ? { top: HEADER_OFFSET } : undefined}
      aria-labelledby="user-dialog-title"
      slotProps={{
        paper: fullScreen ? { sx: { ...dialogPaper.sx, borderRadius: 0 } } : dialogPaper,
        backdrop: fullScreen ? { sx: { top: HEADER_OFFSET } } : undefined,
      }}
    >
      <DialogTitle id="user-dialog-title" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <form id="user-form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}

            {creating && (
              <TextField
                label="Username"
                value={username}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  setUsername(event.target.value)
                  clearError('username')
                }}
                error={Boolean(fieldErrors.username)}
                helperText={fieldErrors.username}
                autoComplete="off"
                autoFocus
                disabled={submitting}
              />
            )}

            <TextField
              label={creating ? 'Password' : 'New password (leave blank to keep)'}
              type="password"
              value={password}
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                setPassword(event.target.value)
                clearError('password')
              }}
              error={Boolean(fieldErrors.password)}
              helperText={fieldErrors.password ?? '12 to 128 characters, no spaces.'}
              autoComplete="new-password"
              disabled={submitting}
            />

            {roleEditable && (
              <TextField
                label="Role"
                select
                value={role}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  setRole(event.target.value as AssignableRole)
                }
                error={Boolean(fieldErrors.role)}
                helperText={fieldErrors.role}
                disabled={submitting}
                slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              >
                <option value="technician">Technician (load and unload)</option>
                <option value="auditor">Auditor (read-only and dashboard)</option>
              </TextField>
            )}
          </Stack>
        </form>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" form="user-form" variant="contained" disabled={submitting}>
          {submitting ? 'Saving…' : creating ? 'Create user' : 'Save changes'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}