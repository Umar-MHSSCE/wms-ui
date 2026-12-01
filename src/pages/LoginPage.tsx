import { useState } from 'react'
import type { FormEvent } from 'react'
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material'
import { Navigate, useLocation } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { FullPageSpinner } from '../auth/RouteGuards'
import GlassPanel from '../components/GlassPanel'
import { brand, cellColors, glass, monoLabelSx } from '../theme'

// The mark is the warehouse itself: a 5x5 grid, A1 (transfer point) in amber,
// and a few filled slots. Purely decorative, so hidden from screen readers.
const FILLED_SLOTS = new Set([6, 12, 24])

function GridMark() {
  return (
    <Box
      aria-hidden
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(5, 10px)', sm: 'repeat(5, 14px)' },
        gap: '3px',
        flexShrink: 0,
        '@media (max-width:359px)': { display: 'none' },
      }}
    >
      {Array.from({ length: 25 }, (_, index) => {
        const isTransfer = index === 0
        const isFilled = FILLED_SLOTS.has(index)
        return (
          <Box
            key={index}
            sx={{
              width: { xs: 10, sm: 14 },
              height: { xs: 10, sm: 14 },
              borderRadius: '3px',
              bgcolor: isTransfer ? cellColors.transfer.border : brand.navy,
              opacity: isTransfer || isFilled ? 1 : 0.14,
            }}
          />
        )
      })}
    </Box>
  )
}

function Tag({ children }: { children: string }) {
  return (
    <Box
      sx={{
        ...glass.light,
        ...monoLabelSx,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        px: 1.75,
        py: 0.75,
        borderRadius: 999,
        color: 'text.secondary',
        boxShadow: '0 4px 14px rgba(2,26,59,0.07)',
      }}
    >
      <Box
        aria-hidden
        sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main' }}
      />
      {children}
    </Box>
  )
}

// Soft coloured blobs behind the card, so the glass has something to blur.
const blobSx = {
  position: 'absolute',
  width: 380,
  height: 380,
  borderRadius: '50%',
  filter: 'blur(70px)',
  pointerEvents: 'none',
} as const

export default function LoginPage() {
  const { status, signIn } = useAuth()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/warehouse'

  if (status === 'loading') return <FullPageSpinner />
  if (status === 'signedIn') return <Navigate to={from} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const name = username.trim()
    if (!name || !password) {
      setError('Enter your username and password.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await signIn(name, password)
      // On success the status flips to signedIn and this page redirects.
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Username or password is incorrect.')
        setPassword('')
      } else if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Something went wrong. Try again.')
      }
      setSubmitting(false)
    }
  }

  return (
    <Box
      component="main"
      sx={{
        position: 'relative',
        // dvh = the visible height on phones (100vh ignores the browser's address bar and causes a useless scroll).
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        p: 2,
        overflow: 'hidden',
      }}
    >
      <Box
        aria-hidden
        sx={{
          ...blobSx,
          top: '10%',
          left: 'calc(50% - 440px)',
          bgcolor: 'rgba(31,111,235,0.26)',
        }}
      />
      <Box
        aria-hidden
        sx={{
          ...blobSx,
          top: '38%',
          left: 'calc(50% + 70px)',
          bgcolor: 'rgba(202,0,22,0.15)',
        }}
      />

      <GlassPanel sx={{ width: '100%', maxWidth: 480, p: { xs: 3, sm: 4.5 } }}>
        <Tag>Warehouse management System</Tag>

        {/* Text on the left, the warehouse mark on the right. */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            mt: 2.5,
            mb: 3.5,
          }}
        >
          <Box>
            <Typography variant="h4" component="h1">
              Every pallet,
              <Box component="span" sx={{ display: 'block', color: 'primary.main' }}>
                in its place.
              </Box>
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1.5 }}>
              Sign in to view the warehouse floor, pallets and shuttle status.
            </Typography>
          </Box>
          <GridMark />
        </Box>

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              label="Username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              autoFocus
              required
              fullWidth
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              fullWidth
            />
            <Button type="submit" variant="contained" size="large" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </Stack>
        </Box>
      </GlassPanel>
    </Box>
  )
}