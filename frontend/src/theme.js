import { createTheme } from '@mui/material/styles'

/*
 * WorldLog 2.0 MUI theme — синхронізовано з tokens.css (Warm Stone / Pale Garden + Deep Emerald).
 * Inter підтримує кирилицю (українську) та латиницю.
 */
const fontFamily = '"Inter", system-ui, -apple-system, sans-serif'

const palette = {
  primary: {
    main: '#3F6A58',
    dark: '#2F5243',
    light: '#E3EFE9',
    contrastText: '#FFFFFF',
  },
  secondary: {
    main: '#5C5750',
    dark: '#45413B',
    light: '#ECEEE7',
    contrastText: '#FFFFFF',
  },
  error: {
    main: '#B83B35',
  },
  warning: {
    main: '#B26A1E',
  },
  text: {
    primary: '#24211D',
    secondary: 'rgba(36, 33, 29, 0.64)',
  },
  background: {
    default: '#E4E6DE',
    paper: '#F6F7F3',
  },
  success: { main: '#2E7D5B', light: '#DCF1E6' },
  divider: 'rgba(36, 33, 29, 0.10)',
}

const theme = createTheme({
  palette,
  shape: { borderRadius: 18 },
  typography: {
    fontFamily,
    h1: {
      fontFamily,
      fontWeight: 800,
      letterSpacing: '-0.03em',
      fontSize: 64,
      lineHeight: 1.05,
    },
    h2: {
      fontFamily,
      fontWeight: 800,
      letterSpacing: '-0.02em',
      fontSize: 48,
      lineHeight: 1.08,
    },
    h3: { fontFamily, fontWeight: 700, letterSpacing: '-0.02em', fontSize: 36 },
    h4: { fontFamily, fontWeight: 700, letterSpacing: '-0.01em', fontSize: 26 },
    h5: { fontFamily, fontWeight: 700, fontSize: 21 },
    h6: { fontFamily, fontWeight: 700, fontSize: 18 },
    body1: { fontFamily, fontWeight: 400, fontSize: 16, lineHeight: 1.6 },
    body2: { fontFamily, fontWeight: 400, fontSize: 14.5, lineHeight: 1.55 },
    button: { fontFamily, fontWeight: 600, textTransform: 'none', letterSpacing: '0.01em' },
    caption: { fontFamily, fontWeight: 500, letterSpacing: '0.06em' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true, disableRipple: false },
      styleOverrides: {
        root: {
          fontFamily,
          borderRadius: 999,
          padding: '10px 22px',
          fontSize: 14.5,
          fontWeight: 600,
        },
        // Текстова кнопка теж має підкладку: голих і обведених кнопок у проєкті немає
        text: {
          backgroundColor: 'color-mix(in srgb, currentColor 8%, transparent)',
          '&:hover': { backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)' },
        },
        textPrimary: { color: 'inherit' },
        containedPrimary: {
          backgroundColor: palette.primary.main,
          '&:hover': { backgroundColor: palette.primary.dark },
        },
        containedSecondary: {
          backgroundColor: palette.secondary.main,
          '&:hover': { backgroundColor: palette.secondary.dark },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          fontFamily,
          borderRadius: 28,
          backgroundColor: palette.background.paper,
          boxShadow: '0 2px 10px rgba(24, 22, 19, 0.05)',
        },
      },
    },
    MuiCardActionArea: {
      styleOverrides: { root: { borderRadius: 28 } },
    },
    MuiPaper: {
      styleOverrides: { root: { borderRadius: 24 } },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 32,
          backgroundColor: '#F6F7F3',
          color: '#24211D',
          boxShadow: '0 12px 44px rgba(15, 14, 20, 0.24), 0 2px 8px rgba(15, 14, 20, 0.12)',
        },
      },
    },
    // Заголовок діалогу — як назви карток, у кожному вікні однаковий
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontFamily: 'var(--font-accent)',
          fontSize: 24,
          fontWeight: 400,
          letterSpacing: 0,
          lineHeight: 1.25,
        },
      },
    },
    MuiInputLabel: {
      defaultProps: { shrink: true },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          fontFamily,
          '& .MuiOutlinedInput-root': { borderRadius: 18 },
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: 999, fontWeight: 600 } },
    },
    MuiAppBar: {
      styleOverrides: {
        root: { boxShadow: 'none', backgroundColor: 'transparent' },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { fontFamily, fontSize: 14, fontWeight: 600, textTransform: 'none' },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { backgroundColor: palette.primary.main },
      },
    },
  },
})

export default theme
