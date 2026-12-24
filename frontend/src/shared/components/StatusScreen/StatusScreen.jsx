import { getWorldTheme } from '../../../features/world/themes'
import Logo from '../Logo/Logo'
import styles from './StatusScreen.module.css'

const LOOKS = {
  crash: { theme: getWorldTheme('sulfur_caves'), cover: '/location-covers/nether-fortress.jpg' },
  lost: { theme: getWorldTheme('skies'), cover: '/world-covers/frozen-shipwreck.jpg' },
  offline: { theme: getWorldTheme('pale_garden'), cover: '/world-covers/rainy-towers.jpg' },
}

/**
 * Повноекранний стан, коли сторінки немає: збій (crash), 404 (lost), недоступний сервер (offline).
 * Виглядає як вхід і реєстрація: текст на кольорі біому, обкладинка праворуч.
 * children: кнопки, перша головна.
 */
export default function StatusScreen({ look = 'crash', title, text, children }) {
  const { theme, cover } = LOOKS[look]
  return (
    <div className={styles.page} style={{ '--accent': theme.accentRed }}>
      <img className={styles.cover} src={cover} alt="" />
      {/* Звичайне посилання: після збою сторінка має завантажитися наново */}
      <a href="/" className={styles.logo} aria-label="WorldLog, на головну">
        <Logo size="sm" />
      </a>
      <main id="main-content" className={styles.main}>
        <div role={look === 'lost' ? undefined : 'alert'}>
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
        <div className={styles.actions}>{children}</div>
      </main>
    </div>
  )
}
