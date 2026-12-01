import { useMemo, useState } from 'react'
import { Alert, Box, Button, Dialog, Skeleton, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { ApiError } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Pallet } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { canOperateStock } from '../../auth/permissions'
import GlassPanel from '../../components/GlassPanel'
import { useNotify } from '../../components/NotifyProvider'
import { POLL_INTERVAL_MS } from '../../config'
import { usePolling } from '../../hooks/usePolling'
import LoadPalletDialog from './LoadPalletDialog'
import LocationCell, { CellLegend } from './LocationCell'
import LocationPanel from './LocationPanel'

const COLUMNS = ['A', 'B', 'C', 'D', 'E'] as const
const ROWS = [1, 2, 3, 4, 5] as const

const gridSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  gap: { xs: 0.5, sm: 1.25 },
  listStyle: 'none',
  // On laptop screens, cap the width so the five rows fit without scrolling.
  width: '100%',
  maxWidth: { md: 'calc(110vh - 250px)' },
  minWidth: { md: 340 },
  mx: 'auto',
  p: 0,
  mt: 0,
  mb: 0,
} as const

export default function WarehousePage() {
  const { user } = useAuth()
  const notify = useNotify()
  const theme = useTheme()
  // Phones/small tablets: details open as a popup over the map instead of far below it.
  const isPhone = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true })
  const canOperate = user ? canOperateStock(user.role) : false

  const { data, error, loading, lastUpdated, refresh } = usePolling(
    api.locations,
    POLL_INTERVAL_MS,
  )
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  // `session` changes on every open so the dialog always starts with a clean form.
  const [loadDialog, setLoadDialog] = useState<{ session: number; location: string } | null>(null)

  const byCode = useMemo(
    () => new Map((data ?? []).map((location) => [location.code, location])),
    [data],
  )
  // Looked up in the latest data, so the panel follows changes from other sessions.
  const selected = selectedCode ? (byCode.get(selectedCode) ?? null) : null

  const storage = (data ?? []).filter((location) => !location.is_transfer_point)
  const occupiedCount = storage.filter((location) => location.occupied).length
  const freeLocations = storage.filter((location) => !location.occupied).map((l) => l.code)

  function openLoadDialog(location = '') {
    setLoadDialog({ session: Date.now(), location })
  }

  function handleLoaded(pallet: Pallet) {
    setLoadDialog(null)
    notify(`Pallet ${pallet.pallet_number} loaded to ${pallet.location}.`, 'success')
    // Select the new pallet only after fresh data arrives, so the panel never
    // flashes "free" for a slot that was just filled.
    void refresh().then(() => setSelectedCode(pallet.location))
  }

  async function handleUnload(code: string) {
    try {
      const result = await api.unloadLocation(code)
      notify(result.detail, 'success')
      if (isPhone) setSelectedCode(null)
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'Unload failed. Try again.', 'error')
    } finally {
      await refresh()
    }
  }

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          mb: 2,
        }}
      >
        <Box>
          <Typography variant="h4" component="h1">
            Warehouse map
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {data
              ? `${occupiedCount} of ${storage.length} storage locations occupied`
              : 'Loading the floor layout…'}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {lastUpdated && (
            <Typography variant="body2" color="text.secondary">
              Updated {lastUpdated.toLocaleTimeString()}
            </Typography>
          )}
          {canOperate && (
            <Button
              variant="contained"
              size="small"
              onClick={() => openLoadDialog()}
              disabled={!data || freeLocations.length === 0}
            >
              Load pallet
            </Button>
          )}
        </Box>
      </Box>

      {error && data && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {error.message} Showing the last known layout and retrying every{' '}
          {POLL_INTERVAL_MS / 1000} seconds.
        </Alert>
      )}
      {error && !data && !loading && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button size="small" variant="outlined" onClick={() => void refresh()}>
              Try again
            </Button>
          }
        >
          {error.message}
        </Alert>
      )}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.5fr) minmax(0, 1fr)' },
          // Phone: map, legend, details. Laptop: map on the left, details + legend on the right.
          gridTemplateAreas: {
            xs: '"map" "legend"',
            md: '"map details" "map legend"',
          },
          gridTemplateRows: { md: 'auto 1fr' },
          columnGap: 3,
          rowGap: { xs: 2.2, md: 2 },
          alignItems: 'start',
        }}
      >
        <GlassPanel sx={{ gridArea: 'map', p: { xs: 1, sm: 2 } }}>
            {data ? (
              <Box
                component="ul"
                aria-label="Warehouse floor: columns A to E, rows 1 to 5"
                sx={gridSx}
              >
                {ROWS.flatMap((row) =>
                  COLUMNS.map((column) => {
                    const code = `${column}${row}`
                    const location = byCode.get(code)
                    const interactive =
                      location !== undefined &&
                      !location.is_transfer_point &&
                      (location.occupied || canOperate)
                    return (
                      <li key={code}>
                        {location ? (
                          <LocationCell
                            location={location}
                            selected={selectedCode === code}
                            onSelect={interactive ? setSelectedCode : undefined}
                          />
                        ) : (
                          <Box aria-hidden sx={{ aspectRatio: '1 / 1' }} />
                        )}
                      </li>
                    )
                  }),
                )}
              </Box>
            ) : (
              <Box role="status" aria-label="Loading warehouse map" sx={gridSx}>
                {Array.from({ length: 25 }, (_, index) => (
                  <Skeleton
                    key={index}
                    variant="rounded"
                    width="100%"
                    height="auto"
                    sx={{ aspectRatio: '1 / 1' }}
                  />
                ))}
              </Box>
            )}
        </GlassPanel>

        {!isPhone && (
          <Box sx={{ gridArea: 'details' }}>
            <LocationPanel
              location={selected}
              onUnload={canOperate ? handleUnload : undefined}
              onLoadHere={canOperate ? openLoadDialog : undefined}
            />
          </Box>
        )}

        <Box sx={{ gridArea: 'legend' }}>
          <CellLegend />
        </Box>
      </Box>

      {isPhone && (
        <Dialog
          open={selected !== null}
          onClose={() => setSelectedCode(null)}
          aria-label={selected ? `Details for ${selected.code}` : undefined}
          slotProps={{
            paper: {
              sx: {
                m: 2,
                width: 'calc(100% - 32px)',
                maxWidth: 400,
                bgcolor: 'transparent',
                boxShadow: 'none',
                backgroundImage: 'none',
                overflow: 'visible',
              },
            },
          }}
        >
          <LocationPanel
            location={selected}
            onUnload={canOperate ? handleUnload : undefined}
            onLoadHere={
              canOperate
                ? (code) => {
                    setSelectedCode(null)
                    openLoadDialog(code)
                  }
                : undefined
            }
          />
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1.5 }}>
            <Button variant="outlined" size="small" onClick={() => setSelectedCode(null)}>
              Close
            </Button>
          </Box>
        </Dialog>
      )}

      {loadDialog && (
        <LoadPalletDialog
          key={loadDialog.session}
          freeLocations={freeLocations}
          initialLocation={loadDialog.location}
          onClose={() => setLoadDialog(null)}
          onLoaded={handleLoaded}
        />
      )}
    </>
  )
}