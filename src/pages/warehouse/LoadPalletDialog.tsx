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
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { ApiError } from '../../api/client'
import type { FieldErrors } from '../../api/client'
import { api } from '../../api/endpoints'
import type { Pallet } from '../../api/types'
import { glass } from '../../theme'

interface Values {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: string
  location: string
}

const MAX_QUANTITY = 100000

// Same rules as the API's LoadSerializer. The API stays the authority; these
// checks only save a round trip and point at the exact field.
function validate(values: Values, freeLocations: string[]): FieldErrors {
  const errors: FieldErrors = {}

  const palletNumber = values.pallet_number.trim()
  if (!palletNumber) errors.pallet_number = 'Enter the pallet number.'
  else if (palletNumber.length > 50) errors.pallet_number = 'Use at most 50 characters.'

  const barcode = values.barcode.trim()
  if (!barcode) errors.barcode = 'Enter the barcode.'
  else if (barcode.length > 50) errors.barcode = 'Use at most 50 characters.'

  const product = values.product_name.trim()
  if (!product) errors.product_name = 'Enter the product name.'
  else if (product.length > 100) errors.product_name = 'Use at most 100 characters.'

  const quantityText = values.quantity.trim()
  if (!/^\d+$/.test(quantityText)) {
    errors.quantity = 'Enter a whole number.'
  } else {
    const quantity = Number(quantityText)
    if (quantity < 1 || quantity > MAX_QUANTITY) {
      errors.quantity = `Quantity must be between 1 and ${MAX_QUANTITY.toLocaleString()}.`
    }
  }

  if (!values.location) errors.location = 'Choose a destination location.'
  else if (!freeLocations.includes(values.location)) {
    errors.location = 'That location was just taken. Choose another.'
  }

  return errors
}

interface LoadPalletDialogProps {
  /** Free storage locations, kept current by the page's polling. */
  freeLocations: string[]
  initialLocation: string
  onClose: () => void
  onLoaded: (pallet: Pallet) => void
}

// On phones the dialog is full-screen but starts below the sticky header, so the nav bar stays visible.
const HEADER_OFFSET = 56

const dialogPaper = {
  sx: { ...glass.light, background: 'rgba(255,255,255,0.94)', borderRadius: '24px' },
}

export default function LoadPalletDialog({
  freeLocations,
  initialLocation,
  onClose,
  onLoaded,
}: LoadPalletDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))

  const [values, setValues] = useState<Values>({
    pallet_number: '',
    barcode: '',
    product_name: '',
    quantity: '',
    location: initialLocation,
  })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Another session may fill the chosen slot while this dialog is open.
  const locationTaken = values.location !== '' && !freeLocations.includes(values.location)
  const shownErrors: FieldErrors = {
    ...fieldErrors,
    ...(locationTaken ? { location: 'That location was just taken. Choose another.' } : {}),
  }

  const field = (name: keyof Values) => ({
    value: values[name],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = event.target.value
      setValues((current) => ({ ...current, [name]: next }))
      setFieldErrors((current) => {
        if (!current[name]) return current
        const copy = { ...current }
        delete copy[name]
        return copy
      })
    },
    error: Boolean(shownErrors[name]),
    helperText: shownErrors[name],
    disabled: submitting,
    fullWidth: true,
  })

  function handleClose() {
    if (!submitting) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const errors = validate(values, freeLocations)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setFormError('Please fix the highlighted fields.')
      return
    }

    setSubmitting(true)
    setFormError(null)
    try {
      const pallet = await api.loadPallet({
        pallet_number: values.pallet_number.trim(),
        barcode: values.barcode.trim(),
        product_name: values.product_name.trim(),
        quantity: Number(values.quantity.trim()),
        location: values.location,
      })
      onLoaded(pallet)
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

  const noFreeLocations = freeLocations.length === 0

  return (
    <Dialog
      open
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      sx={fullScreen ? { top: HEADER_OFFSET } : undefined}
      aria-labelledby="load-pallet-title"
      slotProps={{
        paper: fullScreen ? { sx: { ...dialogPaper.sx, borderRadius: 0 } } : dialogPaper,
        backdrop: fullScreen ? { sx: { top: HEADER_OFFSET } } : undefined,
      }}
    >
      <DialogTitle id="load-pallet-title" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
        Load pallet
      </DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2.5 }}>
          The pallet is prepared at A1, then the shuttle moves it to the location you choose.
        </Typography>

        <form id="load-pallet-form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2}>
            {noFreeLocations && (
              <Alert severity="warning">
                All storage locations are occupied. Unload a pallet to free one.
              </Alert>
            )}
            {formError && <Alert severity="error">{formError}</Alert>}

            <TextField
              {...field('pallet_number')}
              label="Pallet number"
              autoFocus
              autoComplete="off"
              slotProps={{ htmlInput: { maxLength: 50 } }}
            />
            <TextField
              {...field('barcode')}
              label="Barcode"
              autoComplete="off"
              slotProps={{ htmlInput: { maxLength: 50 } }}
            />
            <TextField
              {...field('product_name')}
              label="Product name"
              autoComplete="off"
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              {...field('quantity')}
              label="Quantity"
              autoComplete="off"
              helperText={shownErrors.quantity ?? 'Whole units, 1 to 100,000.'}
              slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6 } }}
            />
            <TextField
              {...field('location')}
              label="Destination location"
              select
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="" disabled>
                Choose a free location
              </option>
              {freeLocations.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </TextField>
          </Stack>
        </form>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="load-pallet-form"
          variant="contained"
          disabled={submitting || noFreeLocations}
        >
          {submitting ? 'Loading…' : 'Load pallet'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}