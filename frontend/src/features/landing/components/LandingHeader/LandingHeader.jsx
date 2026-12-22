import { useNavigate } from 'react-router-dom'
import { auth } from '../../../../api'
import Logo from '../../../../shared/components/Logo/Logo'
import styles from './LandingHeader.module.css'

const links = [
  ['Як це працює', '#how-it-works'],
  ['Функціонал', '#functionality'],
  ['FAQ', '#faq'],
  ['Контакти', '#contact'],
]

export default function LandingHeader({ onStart }) {
  const navigate = useNavigate()
  const loggedIn = auth.isAuthenticated()

  return (
    <div className={styles.barWrap}>
      <header className={styles.bar}>
        <a href="#top" className={styles.logoLink} aria-label="WorldLog — на початок">
          <Logo size="sm" className={styles.logo} />
        </a>

        <nav className={styles.nav} aria-label="Навігація">
          {links.map(([label, href]) => (
            <a key={href} href={href} className={styles.navLink}>
              {label}
            </a>
          ))}
        </nav>

        <div className={styles.actions}>
          {loggedIn ? (
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => navigate('/app')}
            >
              Відкрити кабінет
            </button>
          ) : (
            <>
              <button
                type="button"
                className={styles.glassBtn}
                onClick={() => navigate('/login')}
              >
                Увійти
              </button>
              <button type="button" className={styles.primaryBtn} onClick={onStart}>
                Розпочати
              </button>
            </>
          )}
        </div>
      </header>
    </div>
  )
}
