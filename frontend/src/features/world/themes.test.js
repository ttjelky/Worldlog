import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME_ID, WORLD_THEMES, getWorldTheme, themeDialogStyle } from './themes'

const REQUIRED_KEYS = [
  'id',
  'name',
  'tagline',
  'pageBg',
  'cardBg',
  'tileBg',
  'cardMuted',
  'cardSubtle',
  'accentRed',
  'accentGreen',
  'cover',
  'ink',
  'dialogBg',
  'dialogInk',
  'dialogMuted',
  'dialogOutline',
]

function hexToRgb(hex) {
  const clean = hex.replace('#', '')
  const num = parseInt(clean, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(hexA, hexB) {
  const l1 = luminance(hexA)
  const l2 = luminance(hexB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

describe('world themes', () => {
  it('falls back to default theme for unknown ids', () => {
    expect(getWorldTheme('nope')).toBe(WORLD_THEMES[DEFAULT_THEME_ID])
    expect(getWorldTheme(undefined)).toBe(WORLD_THEMES[DEFAULT_THEME_ID])
  })

  it('every theme has all required keys', () => {
    for (const theme of Object.values(WORLD_THEMES)) {
      for (const key of REQUIRED_KEYS) {
        expect(theme[key], `${theme.id} missing ${key}`).toBeTruthy()
      }
    }
  })

  it('theme ids match their keys', () => {
    for (const [key, theme] of Object.entries(WORLD_THEMES)) {
      expect(theme.id).toBe(key)
    }
  })

  it('themeDialogStyle exposes dialog variables and colorScheme', () => {
    const lightStyle = themeDialogStyle('sulfur_caves')
    expect(lightStyle['--accent']).toBeTruthy()
    expect(lightStyle['--dialog-bg']).toBeTruthy()
    expect(lightStyle['--dialog-ink']).toBeTruthy()
    expect(lightStyle.colorScheme).toBe('light')

    const darkStyle = themeDialogStyle('trial_palace')
    expect(darkStyle.colorScheme).toBe('dark')
  })

  it('meets WCAG AA (>= 4.5:1) contrast for white text on card accents across all biomes', () => {
    for (const theme of Object.values(WORLD_THEMES)) {
      expect(
        contrastRatio('#ffffff', theme.accentRed),
        `${theme.id}.accentRed (${theme.accentRed})`,
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastRatio('#ffffff', theme.accentGreen),
        `${theme.id}.accentGreen (${theme.accentGreen})`,
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastRatio('#ffffff', theme.cover),
        `${theme.id}.cover (${theme.cover})`,
      ).toBeGreaterThanOrEqual(4.5)
      expect(
        contrastRatio(theme.ink, theme.pageBg),
        `${theme.id}.ink on pageBg`,
      ).toBeGreaterThanOrEqual(7.0)
      expect(
        contrastRatio(theme.dialogInk, theme.dialogBg),
        `${theme.id}.dialogInk on dialogBg`,
      ).toBeGreaterThanOrEqual(7.0)
      expect(
        contrastRatio(theme.activeInk, theme.activeBg),
        `${theme.id}.activeInk on activeBg`,
      ).toBeGreaterThanOrEqual(7.0)
    }
  })

  it('keeps page, card and tile apart and their captions readable', () => {
    for (const theme of Object.values(WORLD_THEMES)) {
      expect(
        contrastRatio(theme.cardBg, theme.pageBg),
        `${theme.id}: card on page`,
      ).toBeGreaterThanOrEqual(1.18)
      expect(
        contrastRatio(theme.tileBg, theme.cardBg),
        `${theme.id}: tile on card`,
      ).toBeGreaterThanOrEqual(1.15)
      for (const surface of [theme.cardBg, theme.tileBg]) {
        expect(contrastRatio(theme.ink, surface), `${theme.id}: ink`).toBeGreaterThanOrEqual(9)
        expect(
          contrastRatio(theme.cardMuted, surface),
          `${theme.id}: muted`,
        ).toBeGreaterThanOrEqual(7)
        expect(
          contrastRatio(theme.cardSubtle, surface),
          `${theme.id}: subtle`,
        ).toBeGreaterThanOrEqual(5.9)
      }
    }
  })
})
