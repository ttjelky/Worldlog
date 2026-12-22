import { useState } from 'react'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import { auth } from '../../../../api'
import { WORLD_THEMES } from '../../../world/themes'
import styles from './Hero.module.css'

const PREVIEW_BIOMES = ['pale_garden', 'sulfur_caves', 'amethyst', 'trial_palace', 'cherry_grove']

function scrollTo(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function Hero({ onStart }) {
  const loggedIn = auth.isAuthenticated()
  const [biomeId, setBiomeId] = useState('pale_garden')
  const biome = WORLD_THEMES[biomeId] || WORLD_THEMES.pale_garden

  return (
    <section
      className={styles.heroSection}
      id="top"
      style={{ '--hero-biome': biome.cover }}
    >
      <div className={styles.heroInner}>
        <div className={styles.heroMain}>
          <p className={styles.eyebrow}>WorldLog · Літопис твоїх Minecraft-світів</p>
          <h1 className={styles.heroTitle}>
            Керуй
            <br />
            своїми світами
          </h1>
          <p className={styles.heroSubtitle}>
            Персонажі, локації з координатами, задачі, проєкти, хроніка епох та власна Вікі-книга —
            у єдиному просторі для тебе й твоєї команди.
          </p>

          <div className={styles.heroButtons}>
            <button type="button" onClick={onStart} className={styles.heroCta}>
              {loggedIn ? 'Відкрити кабінет' : 'Створити перший світ'}
              <ArrowForwardIcon fontSize="small" />
            </button>
            <button
              type="button"
              onClick={() => scrollTo('functionality')}
              className={styles.heroRound}
              aria-label="Гортай до можливостей"
            >
              <ArrowDownwardIcon fontSize="small" />
            </button>
          </div>

          <div className={styles.biomeSwitcher}>
            <span className={styles.biomeLabel}>Приміряй біом:</span>
            <div className={styles.biomePills} role="group" aria-label="Прев'ю біомних тем">
              {PREVIEW_BIOMES.map((id) => {
                const t = WORLD_THEMES[id]
                const active = id === biomeId
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    className={`${styles.biomePill} ${active ? styles.biomePillActive : ''}`}
                    onClick={() => setBiomeId(id)}
                  >
                    <span
                      className={styles.biomeDot}
                      style={{ background: t.pageBg }}
                      aria-hidden="true"
                    />
                    {t.name}
                  </button>
                )
              })}
            </div>
          </div>

          <div className={styles.statStrip}>
            <div className={styles.statTile}>
              <span className={styles.statValue}>9</span>
              <span className={styles.statLabel}>Біомних тем</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statValue}>14</span>
              <span className={styles.statLabel}>Модулів дошки</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statValue}>Вікі</span>
              <span className={styles.statLabel}>Книга й граф звʼязків</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statValue}>Команда</span>
              <span className={styles.statLabel}>Ролі та спільний доступ</span>
            </div>
          </div>
        </div>

        <div className={styles.heroCoverWrap} aria-hidden="true">
          <img
            src="/world-covers/ancient-ruins.jpg"
            alt=""
            className={styles.heroImg}
          />
        </div>
      </div>
    </section>
  )
}
