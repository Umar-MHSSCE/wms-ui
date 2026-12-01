import { Box, ButtonBase, SvgIcon, Typography } from '@mui/material'
import type { WarehouseLocation } from '../../api/types'
import { brand, cellColors } from '../../theme'

export type CellState = 'free' | 'occupied' | 'transfer'

export const STATE_LABEL: Record<CellState, string> = {
  free: 'Free',
  occupied: 'Occupied',
  transfer: 'Transfer point',
}

const SHORT_LABEL: Record<CellState, string> = {
  free: 'Free',
  occupied: 'In use',
  transfer: 'Transfer',
}

const NARROW = '@media (max-width:359px)'

export function cellState(location: WarehouseLocation): CellState {
  if (location.is_transfer_point) return 'transfer'
  return location.occupied ? 'occupied' : 'free'
}

// A second signal besides colour: each state has its own shape and its own word.
export function StateIcon({ state, size }: { state: CellState; size: number | object }) {
  return (
    <SvgIcon aria-hidden viewBox="0 0 24 24" sx={{ fontSize: size, flexShrink: 0 }}>
      {state === 'free' && (
        <>
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
          <path
            d="M8 12.5l3 3 5-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {state === 'occupied' && (
        <>
          <rect x="5" y="4" width="14" height="10" rx="2" fill="currentColor" />
          <rect x="3" y="16" width="18" height="4" rx="1.5" fill="currentColor" />
        </>
      )}
      {state === 'transfer' && (
        <path
          d="M4 9h13m0 0l-3.5-3.5M17 9l-3.5 3.5M20 15H7m0 0l3.5-3.5M7 15l3.5 3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </SvgIcon>
  )
}

// Hover only tints the background. No shadow, border or position change.
const HOVER_BG: Record<CellState, string> = {
  free: '#D3EBDB',
  occupied: '#F7D4CF',
  transfer: cellColors.transfer.bg,
}

interface LocationCellProps {
  location: WarehouseLocation
  selected: boolean
  /** Leave undefined for cells that cannot be opened (they render as plain labels). */
  onSelect?: (code: string) => void
}

function describe(location: WarehouseLocation, state: CellState): string {
  if (state === 'transfer') return `${location.code}, transfer point`
  if (state === 'free') return `${location.code}, free`
  const pallet = location.pallet
  return pallet
    ? `${location.code}, occupied, pallet ${pallet.pallet_number}, ${pallet.product_name}`
    : `${location.code}, occupied`
}

export default function LocationCell({ location, selected, onSelect }: LocationCellProps) {
  const state = cellState(location)
  const colors = cellColors[state]

  const sx = {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    width: '100%',
    minWidth: 0,
    // A little wider than tall on laptops, so the whole 5x5 floor fits on screen.
    aspectRatio: { xs: '1 / 1', md: '1.1 / 1' },
    textAlign: 'left',
    p: { xs: 0.5, sm: 1.25 },
    overflow: 'hidden',
    borderRadius: { xs: '10px', sm: '16px' },
    borderStyle: 'solid',
    borderWidth: { xs: '1.5px', sm: '2px' },
    borderColor: colors.border,
    bgcolor: colors.bg,
    color: colors.text,
    outline: selected ? `3px solid ${brand.navy}` : 'none',
    outlineOffset: 2,
    transition: 'background-color 0.15s ease',
  } as const

  const content = (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
        }}
      >
        <Typography
          component="span"
          sx={{
            fontWeight: 800,
            fontSize: { xs: 15, sm: 20 },
            lineHeight: 1,
            letterSpacing: '-0.02em',
          }}
        >
          {location.code}
        </Typography>
        <StateIcon state={state} size={{ xs: 12, sm: 18 }} />
      </Box>

      <Box sx={{ width: '100%', minWidth: 0 }}>
        <Typography
          component="span"
          sx={{ display: 'block', fontWeight: 700, fontSize: { xs: 10, sm: 12 }, lineHeight: 1.2 }}
        >
          {/* Very narrow phones (< 360px) get a shorter word so it never gets clipped. */}
          <Box component="span" sx={{ [NARROW]: { display: 'none' } }}>
            {STATE_LABEL[state]}
          </Box>
          <Box component="span" sx={{ display: 'none', [NARROW]: { display: 'inline' } }}>
            {SHORT_LABEL[state]}
          </Box>
        </Typography>
        {location.pallet && (
          <Typography
            component="span"
            noWrap
            sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 11, opacity: 0.85 }}
          >
            {location.pallet.pallet_number}
          </Typography>
        )}
      </Box>
    </>
  )

  if (!onSelect) {
    return (
      <Box role="img" aria-label={describe(location, state)} sx={sx}>
        {content}
      </Box>
    )
  }

  return (
    <ButtonBase
      aria-label={describe(location, state)}
      aria-pressed={selected}
      onClick={() => onSelect(location.code)}
      sx={{ ...sx, cursor: 'pointer', '&:hover': { bgcolor: HOVER_BG[state] } }}
    >
      {content}
    </ButtonBase>
  )
}

const LEGEND: CellState[] = ['free', 'occupied', 'transfer']

export function CellLegend() {
  return (
    <Box
      component="ul"
      aria-label="Legend"
      sx={{ display: 'flex', flexWrap: 'wrap', columnGap: { xs: 1.5, sm: 2 }, rowGap: 0.5, listStyle: 'none', m: 0, p: 0 }}
    >
      {LEGEND.map((state) => (
        <Box
          component="li"
          key={state}
          sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1 } }}
        >
          <Box
            sx={{
              width: { xs: 20, sm: 26 },
              height: { xs: 20, sm: 26 },
              display: 'grid',
              placeItems: 'center',
              borderRadius: '8px',
              border: `2px solid ${cellColors[state].border}`,
              bgcolor: cellColors[state].bg,
              color: cellColors[state].text,
            }}
          >
            <StateIcon state={state} size={{ xs: 13, sm: 16 }} />
          </Box>
          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: { xs: 12, sm: 14 } }}>
            {state === 'transfer' ? 'A1 transfer point' : `${STATE_LABEL[state]} storage`}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}