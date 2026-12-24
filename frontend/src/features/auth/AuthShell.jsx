import { Link } from 'react-router-dom'
import Logo from '../../shared/components/Logo/Logo'
import { getWorldTheme } from '../world/themes'
import styles from './AuthShell.module.css'

const LOOKS = {
  login: { theme: getWorldTheme('amethyst'), cover: '/world-covers/moonlit-lake.jpg' },
  register: { theme: getWorldTheme('pale_garden'), cover: '/world-covers/birch-forest.jpg' },
}

/** Шапка світу на весь екран: колір біому з формою ліворуч, обкладинка праворуч. */
export default function AuthShell({ look, title, text, children, footer }) {
  const { theme, cover } = LOOKS[look]
  return (
    <div
      className={styles.page}
      style={{
        '--accent': theme.accentRed,
        '--card': theme.cardBg,
        '--ink': theme.ink,
        '--muted': theme.cardMuted,
      }}
    >
      <img className={styles.cover} src={cover} alt="" />
      <Link to="/" className={styles.logo} aria-label="WorldLog, на головну">
        <Logo size="sm" />
      </Link>
      <main id="main-content" className={styles.main}>
        <h1>{title}</h1>
        <p className={styles.text}>{text}</p>
        <div className={styles.panel}>
          {children}
          <p className={styles.footer}>{footer}</p>
        </div>
      </main>
    </div>
  )
}
