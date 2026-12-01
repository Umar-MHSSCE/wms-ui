import { Alert, Box, Button, LinearProgress, Skeleton, Typography } from '@mui/material'
import { ApiError } from '../../api/client'
import { api } from '../../api/endpoints'
import GlassPanel from '../../components/GlassPanel'
import { POLL_INTERVAL_MS } from '../../config'
import { usePolling } from '../../hooks/usePolling'

function batteryTone(level: number): { color: 'error' | 'warning' | 'success'; label: string } {
  if (level < 20) return { color: 'error', label: 'Low' }
  if (level < 50) return { color: 'warning', label: 'Medium' }
  return { color: 'success', label: 'Good' }
}

export default function ShuttlePage() {
  const { data, error, loading, refresh } = usePolling(api.shuttle, POLL_INTERVAL_MS)

  const notConfigured = error instanceof ApiError && error.status === 404

  return (
    <>
      <Typography variant="h4" component="h1">
        Shuttle status
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
        The shuttle moves pallets between A1 and the storage locations.
      </Typography>

      {error && !notConfigured && (
        <Alert
          severity={data ? 'warning' : 'error'}
          sx={{ mb: 2, maxWidth: 560 }}
          action={
            data ? undefined : (
              <Button size="small" variant="outlined" onClick={() => void refresh()}>
                Try again
              </Button>
            )
          }
        >
          {data ? `${error.message} Showing the last known status.` : error.message}
        </Alert>
      )}
      {notConfigured && (
        <Alert severity="info" sx={{ mb: 2, maxWidth: 560 }}>
          No shuttle is set up yet. An admin can add one in the Django admin.
        </Alert>
      )}

      <GlassPanel sx={{ p: { xs: 2.5, sm: 4 }, maxWidth: 560 }}>
        {data ? (
          <>
            <Typography variant="body2" color="text.secondary">
              Shuttle
            </Typography>
            <Typography variant="h5" component="h2" sx={{ mb: 3 }}>
              {data.identifier}
            </Typography>

            <Box
              component="dl"
              sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 3, rowGap: 2, m: 0 }}
            >
              <Typography component="dt" color="text.secondary">
                Status
              </Typography>
              <Typography component="dd" sx={{ m: 0, fontWeight: 700 }}>
                {data.status.charAt(0).toUpperCase() + data.status.slice(1)}
              </Typography>

              <Typography component="dt" color="text.secondary">
                Battery
              </Typography>
              <Box component="dd" sx={{ m: 0 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 40, lineHeight: 1, letterSpacing: '-0.03em' }}>
                  {data.battery_percent}%
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {batteryTone(data.battery_percent).label}
                </Typography>
              </Box>
            </Box>

            <LinearProgress
              variant="determinate"
              value={Math.max(0, Math.min(100, data.battery_percent))}
              color={batteryTone(data.battery_percent).color}
              aria-label="Battery level"
              sx={{ mt: 3, height: 10, borderRadius: 999, bgcolor: 'rgba(2,26,59,0.08)' }}
            />
          </>
        ) : (
          loading && <Skeleton variant="rounded" height={170} aria-label="Loading shuttle status" />
        )}
      </GlassPanel>
    </>
  )
}