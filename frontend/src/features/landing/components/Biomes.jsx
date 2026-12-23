import { useState } from 'react'
import { WORLD_THEMES } from '../../world/themes'
import styles from './Biomes.module.css'

const THEMES = Object.values(WORLD_THEMES)

export default function Biomes() {
  const [theme, setTheme] = useState(WORLD_THEMES.cherry_grove)
  return (
    <section
      className={styles.biomes}
      style={{
        '--bg': theme.pageBg,
        '--accent': theme.accentRed,
        '--ink': theme.isDark ? '#ffffff' : '#1d1a22',
      }}
    >
      <h2>Кожен світ має свій колір</h2>
      <p>Обери біом, і вся сторінка світу перефарбується під нього. Спробуй просто тут.</p>
      <div className={styles.blocks} role="group" aria-label="Біом">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === theme.id}
            onClick={() => setTheme(t)}
            style={{ '--top': t.accentRed, '--side': t.pageBg }}
          >
            <span className={styles.block} aria-hidden="true" />
            {t.name}
          </button>
        ))}
      </div>
    </section>
  )
}
