import { createTheme } from '@mui/material/styles'

// Palette sampled from the PULSE site: deep navy text, one strong red accent,
// pale blue-white page, frosted-glass surfaces.
export const brand = {
  navy: '#021A3B',
  navyDeep: '#032241',
  red: '#CA0016',
  redDark: '#A8000F',
  blue: '#1F6FEB',
} as const

// Colours for the warehouse grid. Every state also gets a text label and an
// icon in the UI, so colour is never the only signal (brief: accessibility).
// Each text/background pair is at least 7:1 contrast.
export const cellColors = {
  free: { bg: '#E3F3E8', border: '#1B7A43', text: '#14532D' },
  occupied: { bg: '#FBE4E1', border: '#B3261E', text: '#7F1D1D' },
  transfer: { bg: '#FFF1D0', border: '#B7791F', text: '#6B4600' },
} as const

const SANS_STACK =
  '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif'
const MONO_STACK =
  '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, "Cascadia Mono", Consolas, monospace'

/**
 * Frosted-glass surfaces, for sx props. Use them on a FEW big containers
 * (login card, header, dashboard panels). backdrop-filter is expensive, so
 * never put it on every grid cell.
 */
export const glass = {
  light: {
    background: 'linear-gradient(145deg, rgba(255,255,255,0.80), rgba(255,255,255,0.54))',
    border: '1px solid rgba(255,255,255,0.92)',
    backdropFilter: 'blur(20px) saturate(1.5)',
    WebkitBackdropFilter: 'blur(20px) saturate(1.5)',
    boxShadow:
      '0 18px 40px -14px rgba(2,26,59,0.16), 0 2px 6px rgba(2,26,59,0.04), inset 0 1px 0 rgba(255,255,255,0.95)',
    // Browsers without backdrop-filter get a near-opaque panel, still legible.
    '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': {
      background: 'rgba(255,255,255,0.95)',
    },
    '@media (prefers-reduced-transparency: reduce)': {
      background: '#FFFFFF',
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    },
  },
  dark: {
    background: `linear-gradient(160deg, ${brand.navyDeep} 0%, ${brand.navy} 100%)`,
    border: '1px solid rgba(255,255,255,0.10)',
    boxShadow:
      '0 18px 40px -14px rgba(2,26,59,0.45), inset 0 1px 0 rgba(255,255,255,0.12)',
    color: '#FFFFFF',
  },
} as const

/** Small monospace label (pills, section tags). Use sparingly. */
export const monoLabelSx = {
  fontFamily: MONO_STACK,
  fontSize: 12,
  fontWeight: 500,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
} as const

/**
 * Buttons never change shadow, border width or position on hover: the
 * shadow is written once and repeated in :hover/:active, and only the
 * background colour changes. Transitions only touch colour.
 */
function solidButton(rest: string, hover: string, shadow: string) {
  return {
    color: '#FFFFFF',
    backgroundImage: rest,
    boxShadow: shadow,
    '&:hover, &:active': { backgroundImage: hover, boxShadow: shadow, transform: 'none' },
    '&.Mui-disabled': {
      backgroundImage: 'none',
      backgroundColor: 'rgba(2,26,59,0.10)',
      color: 'rgba(2,26,59,0.45)',
      boxShadow: 'none',
    },
  }
}

const GLASS_BUTTON_SHADOW = '0 4px 14px rgba(2,26,59,0.08)'

export const theme = createTheme({
  palette: {
    primary: { main: brand.red, dark: brand.redDark, contrastText: '#FFFFFF' },
    secondary: { main: brand.navy, contrastText: '#FFFFFF' },
    success: { main: '#1B7A43' },
    error: { main: '#B3261E' },
    warning: { main: '#B7791F' },
    info: { main: brand.blue },
    background: { default: '#F3F7FC', paper: '#FFFFFF' },
    text: { primary: brand.navy, secondary: '#4B5B73' },
    divider: 'rgba(2,26,59,0.12)',
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: SANS_STACK,
    h1: { fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.05 },
    h2: { fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.08 },
    h3: { fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.1 },
    h4: {
      fontWeight: 800,
      letterSpacing: '-0.025em',
      lineHeight: 1.15,
      fontSize: '1.5rem',
      '@media (min-width:600px)': { fontSize: '2.125rem' },
    },
    h5: {
      fontWeight: 800,
      letterSpacing: '-0.02em',
      lineHeight: 1.2,
      fontSize: '1.25rem',
      '@media (min-width:600px)': { fontSize: '1.5rem' },
    },
    h6: {
      fontWeight: 700,
      letterSpacing: '-0.01em',
      fontSize: '1rem',
      '@media (min-width:600px)': { fontSize: '1.25rem' },
    },
    body1: {
      fontSize: '0.9375rem',
      '@media (min-width:600px)': { fontSize: '1rem' },
    },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          color: brand.navy,
          backgroundColor: '#F3F7FC',
          backgroundImage: [
            'radial-gradient(900px 520px at 6% 108%, rgba(31,111,235,0.08), transparent 62%)',
            'radial-gradient(760px 460px at 96% -4%, rgba(202,0,22,0.045), transparent 60%)',
            'linear-gradient(135deg, #FBFBFD 0%, #F1F5FC 48%, #E7EFFB 100%)',
          ].join(', '),
          backgroundAttachment: 'fixed',
          minHeight: '100dvh',
        },
        'a:focus-visible, button:focus-visible, [role="button"]:focus-visible': {
          outline: `3px solid ${brand.blue}`,
          outlineOffset: 2,
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
          },
        },
      },
    },

    MuiButtonBase: { defaultProps: { disableRipple: true } },

    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 999,
          padding: '8px 18px',
          minHeight: 40,
          fontWeight: 700,
          // Colour only. No box-shadow/transform/border transitions.
          transition: 'background-color 0.15s ease, color 0.15s ease',
        },
        sizeLarge: { padding: '13px 30px', fontSize: '1rem' },
        sizeSmall: { padding: '5px 14px', minHeight: 34, fontSize: '0.875rem' },
        text: {
          color: brand.navy,
          '&:hover': { backgroundColor: 'rgba(2,26,59,0.06)' },
        },
      },
      variants: [
        {
          props: { variant: 'contained', color: 'primary' },
          style: solidButton(
            'linear-gradient(180deg, #E3001C 0%, #CA0016 100%)',
            'linear-gradient(180deg, #CC0019 0%, #B30013 100%)',
            '0 8px 18px rgba(202,0,22,0.28)',
          ),
        },
        {
          props: { variant: 'contained', color: 'secondary' },
          style: solidButton(
            'linear-gradient(180deg, #0B3768 0%, #032241 100%)',
            'linear-gradient(180deg, #082C55 0%, #021A3B 100%)',
            '0 8px 18px rgba(2,26,59,0.30)',
          ),
        },
        {
          props: { variant: 'contained', color: 'error' },
          style: solidButton(
            'linear-gradient(180deg, #C73A2F 0%, #B3261E 100%)',
            'linear-gradient(180deg, #B02E24 0%, #9C1F18 100%)',
            '0 8px 18px rgba(179,38,30,0.26)',
          ),
        },
        {
          props: { variant: 'contained', color: 'success' },
          style: solidButton(
            'linear-gradient(180deg, #23913F 0%, #1B7A43 100%)',
            'linear-gradient(180deg, #1D7C3A 0%, #166638 100%)',
            '0 8px 18px rgba(27,122,67,0.26)',
          ),
        },
        {
          // Outlined buttons are glass pills with navy text, like the
          // secondary buttons on PULSE.
          props: { variant: 'outlined' },
          style: {
            color: brand.navy,
            backgroundColor: 'rgba(255,255,255,0.72)',
            border: '1px solid rgba(255,255,255,0.95)',
            boxShadow: GLASS_BUTTON_SHADOW,
            '&:hover, &:active': {
              backgroundColor: 'rgba(255,255,255,0.96)',
              border: '1px solid rgba(255,255,255,0.95)',
              boxShadow: GLASS_BUTTON_SHADOW,
              transform: 'none',
            },
            '&.Mui-disabled': {
              border: '1px solid rgba(255,255,255,0.95)',
              color: 'rgba(2,26,59,0.4)',
              boxShadow: GLASS_BUTTON_SHADOW,
            },
          },
        },
      ],
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          backgroundColor: 'rgba(255,255,255,0.72)',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(2,26,59,0.20)' },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(2,26,59,0.42)' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: brand.red,
            borderWidth: 2,
          },
        },
      },
    },

    MuiAlert: { styleOverrides: { root: { borderRadius: 14 } } },
    MuiPaper: { defaultProps: { elevation: 0 } },
  },
})