import { Link, NavLink } from 'react-router-dom'
import Logo from '../Logo/Logo'
import NavTools from './NavTools'
import styles from './Navbar.module.css'

/**
 * Один тихий рядок угорі сторінки. Скролиться разом із контентом і не має власного
 * фону: колір бере від сторінки або білий поверх обкладинки (onHero).
 */
export default function Navbar({ onHero = false }) {
  return (
    <nav className={`${styles.navbar} ${onHero ? styles.onHero : ''}`} aria-label="Головне меню">
      <div className={styles.inner}>
        <Link to="/app" className={styles.logo} aria-label="WorldLog, на головну">
          <Logo size="sm" plain />
        </Link>
        <NavLink to="/app" end className={styles.link}>
          Світи
        </NavLink>
        <NavLink to="/app/friends" className={styles.link}>
          Друзі
        </NavLink>
        <NavTools />
      </div>
    </nav>
  )
}
