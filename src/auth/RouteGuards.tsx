import { Box, Button, CircularProgress, Container, Typography } from '@mui/material'
import { Link as RouterLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import type { Role } from '../api/types'
import { useAuth } from './AuthContext'
import { ROLE_LABELS } from './permissions'

export function FullPageSpinner() {
  return (
    <Box
      role="status"
      aria-label="Loading"
      sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}
    >
      <CircularProgress />
    </Box>
  )
}

/** Wraps every page that needs a signed-in user. */
export function RequireAuth() {
  const { status, signedOutByUser } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullPageSpinner />
  if (status === 'signedOut') {
    // Remember where the user was heading so login can send them back, except
    // after an explicit sign-out: the next user starts from the default page.
    return <Navigate to="/login" replace state={signedOutByUser ? null : { from: location }} />
  }
  return <Outlet />
}

function AccessDenied({ role }: { role: Role }) {
  return (
    <Container maxWidth="sm" sx={{ py: 10 }}>
      <Typography variant="h5" component="h1" gutterBottom>
        You don’t have access to this page
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        The {ROLE_LABELS[role]} role can’t open this section. Ask an admin if you need access.
      </Typography>
      <Button component={RouterLink} to="/warehouse" variant="contained">
        Back to warehouse map
      </Button>
    </Container>
  )
}

/** Nested inside RequireAuth. Shows a clear message instead of a blank page. */
export function RequireRole({ allow }: { allow: (role: Role) => boolean }) {
  const { user } = useAuth()
  if (!user) return null
  if (!allow(user.role)) return <AccessDenied role={user.role} />
  return <Outlet />
}