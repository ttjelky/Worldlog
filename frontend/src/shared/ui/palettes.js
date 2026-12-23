/* Палітри сторінок застосунку. Кожна сторінка має власний суцільний колір,
   як вікі має пергамент. Сторінка світів бере палітру теми останнього світу. */
const PALETTES = {
  ocean: { bg: '#CDE7EA', ink: '#14292C', accent: '#1F6470' },
  moss: { bg: '#DCE8C3', ink: '#1F2915', accent: '#47652B' },
  map: { bg: '#F0E2C0', ink: '#2E2316', accent: '#7A5524' },
}

function toVars({ bg, ink, accent, isDark = false }) {
  return {
    '--page-bg': bg,
    '--page-ink': ink,
    '--page-accent': accent,
    // На темних біомах сам акцент затемний для тексту й іконок
    '--page-accent-ink': isDark ? `color-mix(in srgb, ${accent} 45%, white)` : accent,
    '--tile-base': isDark ? '#2b2b31' : '#ffffff',
    '--page-surface': isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.6)',
    '--page-surface-hover': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.88)',
    colorScheme: isDark ? 'dark' : 'light',
  }
}

export const paletteVars = (name) => toVars(PALETTES[name])

/** Діалог у порталі не бачить --page-accent, тож сторінка передає колір сама. */
export const paletteAccent = (name) => PALETTES[name].accent

export const themeVars = (theme) =>
  toVars({
    bg: theme.pageBg,
    ink: theme.ink,
    accent: theme.accentRed,
    isDark: theme.isDark,
  })
