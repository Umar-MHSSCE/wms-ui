import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Typography,
} from '@mui/material'
import type { WarehouseLocation } from '../../api/types'
import GlassPanel from '../../components/GlassPanel'
import { glass, monoLabelSx } from '../../theme'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const dialogPaper = {
  sx: { ...glass.light, background: 'rgba(255,255,255,0.94)', borderRadius: '24px' },
}

interface DetailsProps {
  location: WarehouseLocation
  onUnload?: (code: string) => Promise<void>
  onLoadHere?: (code: string) => void
}

function Details({ location, onUnload, onLoadHere }: DetailsProps) {
  // Remember WHICH pallet the user agreed to unload. If another session swaps
  // the pallet meanwhile, the confirmation closes instead of hitting the new one.
  const [confirmFor, setConfirmFor] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const pallet = location.pallet

  async function confirmUnload() {
    if (!onUnload || busy) return
    setBusy(true)
    try {
      await onUnload(location.code)
    } finally {
      setBusy(false)
      setConfirmFor(null)
    }
  }

  if (!pallet) {
    return (
      <>
        <Typography variant="h6" component="h2">
          {location.code} is free
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          No pallet is stored here.
        </Typography>
        {onLoadHere && (
          <Button variant="contained" sx={{ mt: 2.5 }} onClick={() => onLoadHere(location.code)}>
            Load pallet here
          </Button>
        )}
      </>
    )
  }

  const rows: [string, ReactNode][] = [
    ['Location', location.code],
    ['Product', pallet.product_name],
    ['Quantity', `${pallet.quantity.toLocaleString()} units`],
    [
      'Barcode',
      <Box component="span" sx={{ fontFamily: monoLabelSx.fontFamily }}>
        {pallet.barcode}
      </Box>,
    ],
    ['Loaded', dateFormat.format(new Date(pallet.loaded_at))],
    ['Loaded by', pallet.loaded_by ?? 'Unknown'],
  ]

  return (
    <>
      <Typography variant="h6" component="h2" sx={{ mb: 2 }}>
        Pallet {pallet.pallet_number}
      </Typography>
      <Box
        component="dl"
        sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2.5, rowGap: 1.25, m: 0 }}
      >
        {rows.map(([label, value]) => (
          <Box key={label} sx={{ display: 'contents' }}>
            <Typography component="dt" color="text.secondary" variant="body2">
              {label}
            </Typography>
            <Typography
              component="dd"
              variant="body2"
              sx={{ m: 0, fontWeight: 600, overflowWrap: 'anywhere' }}
            >
              {value}
            </Typography>
          </Box>
        ))}
      </Box>

      {onUnload && (
        <Button
          variant="contained"
          color="error"
          sx={{ mt: 3 }}
          onClick={() => setConfirmFor(pallet.pallet_number)}
        >
          Unload pallet
        </Button>
      )}

      <Dialog
        open={confirmFor === pallet.pallet_number}
        onClose={() => !busy && setConfirmFor(null)}
        aria-labelledby="unload-title"
        slotProps={{ paper: dialogPaper }}
      >
        <DialogTitle id="unload-title" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
          Unload pallet {pallet.pallet_number}?
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            The shuttle returns the pallet from {location.code} to A1 and it leaves warehouse
            stock. This can’t be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setConfirmFor(null)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={() => void confirmUnload()} disabled={busy}>
            {busy ? 'Unloading…' : 'Unload pallet'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

interface LocationPanelProps {
  location: WarehouseLocation | null
  /** Only passed for roles that may unload. */
  onUnload?: (code: string) => Promise<void>
  /** Only passed for roles that may load. */
  onLoadHere?: (code: string) => void
}

/** Details of the selected location. Updates live while the map polls. */
export default function LocationPanel({ location, onUnload, onLoadHere }: LocationPanelProps) {
  return (
    <GlassPanel sx={{ p: { xs: 2.5, sm: 3 } }}>
      <Box aria-live="polite">
        {location ? (
          <Details
            key={location.code}
            location={location}
            onUnload={onUnload}
            onLoadHere={onLoadHere}
          />
        ) : (
          <>
            <Typography variant="h6" component="h2">
              Pallet details
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              {onLoadHere
                ? 'Select a location to see its pallet, or to load one there.'
                : 'Select an occupied location on the map to see its pallet.'}
            </Typography>
          </>
        )}
      </Box>
    </GlassPanel>
  )
}