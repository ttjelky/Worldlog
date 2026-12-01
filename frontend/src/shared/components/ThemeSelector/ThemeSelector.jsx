import { useRef } from 'react'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import { WORLD_THEMES, getWorldTheme } from '../../../features/world/themes'
import styles from './ThemeSelector.module.css'

const THEME_LIST = Object.values(WORLD_THEMES)

export default function ThemeSelector({
  value,
  onChange,
  dark = false,
  worldName = '',
  currentSavedTheme = null,
  compact = false,
}) {
  const radioRefs = useRef([])
  const activeTheme = getWorldTheme(value)
  const isPreviewingChange = Boolean(currentSavedTheme && activeTheme.id !== currentSavedTheme)

  const handleRadioKeyDown = (e, index) => {
    let nextIndex = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (index + 1) % THEME_LIST.length
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (index - 1 + THEME_LIST.length) % THEME_LIST.length
    } else if (e.key === 'Home') {
      nextIndex = 0
    } else if (e.key === 'End') {
      nextIndex = THEME_LIST.length - 1
    }
    if (nextIndex === null) return
    e.preventDefault()
    const nextTheme = THEME_LIST[nextIndex]
    onChange(nextTheme.id)
    radioRefs.current[nextIndex]?.focus()
  }

  return (
    <div className={dark ? `${styles.root} ${styles.dark}` : styles.root}>
      {!compact && (
        <div
          className={styles.stage}
          data-stage-dark={activeTheme.isDark ? 'true' : 'false'}
          style={{
            '--stage-bg': activeTheme.pageBg,
            '--stage-ink': activeTheme.ink,
            '--stage-red': activeTheme.accentRed,
            '--stage-green': activeTheme.accentGreen,
            '--stage-cover': activeTheme.cover,
            '--stage-active-bg': activeTheme.activeBg,
            '--stage-active-ink': activeTheme.activeInk,
          }}
        >
          <div className={styles.stageHeader}>
            <div className={styles.stageMeta}>
              <div className={styles.stageTitleRow}>
                <span className={styles.stageName}>{activeTheme.name}</span>
                <span className={styles.modeBadge}>
                  {activeTheme.isDark ? (
                    <>
                      <DarkModeOutlinedIcon sx={{ fontSize: 13 }} aria-hidden="true" />
                      Темна
                    </>
                  ) : (
                    <>
                      <LightModeOutlinedIcon sx={{ fontSize: 13 }} aria-hidden="true" />
                      Світла
                    </>
                  )}
                </span>
                {isPreviewingChange && (
                  <span className={styles.previewBadge}>Прев’ю</span>
                )}
              </div>
              <p className={styles.stageTagline}>{activeTheme.tagline}</p>
            </div>
            {isPreviewingChange && (
              <button
                type="button"
                className={styles.resetBtn}
                onClick={() => onChange(currentSavedTheme)}
              >
                <RestartAltRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                Повернути
              </button>
            )}
          </div>

          <div className={styles.miniBoard} aria-hidden="true">
            <div className={styles.miniHero}>
              <div className={styles.miniHeroMain}>
                <div className={styles.miniHeroTitle}>
                  {worldName?.trim() || 'Назва світу'}
                </div>
                <div className={styles.miniChips}>
                  <span className={styles.miniChip} />
                  <span className={styles.miniChipShort} />
                </div>
                <div className={styles.miniStats}>
                  <span className={styles.miniStatTile} />
                  <span className={styles.miniStatTile} />
                  <span className={styles.miniStatTile} />
                </div>
              </div>
              <div className={styles.miniHeroCover} />
            </div>

            <div className={styles.miniRow}>
              <div className={`${styles.miniCard} ${styles.miniCardGreen}`}>
                <div className={styles.miniCardHead}>
                  <span className={styles.miniCardIcon} />
                  <span className={styles.miniCardBar} />
                </div>
                <div className={styles.miniCardLines}>
                  <span className={styles.miniLine} />
                  <span className={styles.miniLineShort} />
                </div>
              </div>
              <div className={`${styles.miniCard} ${styles.miniCardRed}`}>
                <div className={styles.miniCardHead}>
                  <span className={styles.miniCardIcon} />
                  <span className={styles.miniCardBar} />
                </div>
                <div className={styles.miniCardTiles}>
                  <span className={styles.miniTile} />
                  <span className={styles.miniTile} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={styles.options} role="radiogroup" aria-label="Біоми та теми світу">
        {THEME_LIST.map((theme, index) => {
          const selected = activeTheme.id === theme.id
          return (
            <button
              key={theme.id}
              ref={(el) => {
                radioRefs.current[index] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              className={`${styles.option} ${selected ? styles.selected : ''}`}
              style={{
                '--ts-selected': theme.accentRed,
                '--card-page-bg': theme.pageBg,
                '--card-red': theme.accentRed,
                '--card-green': theme.accentGreen,
                '--card-cover': theme.cover,
              }}
              onClick={() => onChange(theme.id)}
              onKeyDown={(e) => handleRadioKeyDown(e, index)}
            >
              <span
                className={`${styles.preview} ${theme.isDark ? styles.previewDark : ''}`}
                aria-hidden="true"
              >
                <span className={styles.previewHero}>
                  <span className={styles.previewHeroBar} />
                  <span className={styles.previewHeroCover} />
                </span>
                <span className={styles.previewCardsRow}>
                  <span className={styles.previewCardGreen} />
                  <span className={styles.previewCardRed} />
                </span>
                <span className={styles.previewModePill}>
                  {theme.isDark ? (
                    <DarkModeOutlinedIcon sx={{ fontSize: 11 }} />
                  ) : (
                    <LightModeOutlinedIcon sx={{ fontSize: 11 }} />
                  )}
                </span>
              </span>

              <span className={styles.optionBody}>
                <span className={styles.optionName}>{theme.name}</span>
                {theme.tagline && (
                  <span className={styles.optionTagline}>{theme.tagline}</span>
                )}
                <span className={styles.swatches} aria-hidden="true">
                  <span className={styles.swatch} style={{ background: theme.accentRed }} />
                  <span className={styles.swatch} style={{ background: theme.accentGreen }} />
                  <span className={styles.swatch} style={{ background: theme.cover }} />
                </span>
              </span>

              {selected && (
                <span className={styles.check} aria-hidden="true">
                  <CheckRoundedIcon sx={{ fontSize: 15 }} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
