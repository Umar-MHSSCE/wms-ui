import { Box } from '@mui/material'
import type { BoxProps } from '@mui/material'
import { glass } from '../theme'

interface GlassPanelProps extends BoxProps {
  /** light = frosted white glass, dark = solid navy panel (for emphasis). */
  tone?: 'light' | 'dark'
}

/** The one reusable frosted surface. Layout and spacing come from sx. */
export default function GlassPanel({ tone = 'light', sx, ...rest }: GlassPanelProps) {
  return (
    <Box
      {...rest}
      sx={[
        { position: 'relative', borderRadius: '24px', ...glass[tone] },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  )
}