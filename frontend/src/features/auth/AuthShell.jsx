import { Link } from 'react-router-dom'
import Logo from '../../shared/components/Logo/Logo'
import Scene from '../../shared/components/Scene/Scene'
import { EVERYTHING } from '../../shared/components/Scene/terrain'
import styles from './AuthShell.module.css'

/** Вхід веде в нічне селище, що вже збудоване, реєстрація в порожній ранковий світ. */
export default function AuthShell({ scene, title, children, footer }) {
  const settled = scene === 'night'
  return (
    <div className={`${styles.page} ${settled ? styles.night : styles.morning}`}>
      <span className={styles.orb} aria-hidden="true" />
      <Scene time={scene} built={settled ? EVERYTHING : []} className={styles.scene} />
      <Link to="/" className={styles.logo} aria-label="WorldLog, на головну">
        <Logo size="sm" plain />
      </Link>
      <main id="main-content" className={styles.panel}>
        <h1>{title}</h1>
        {children}
        <p className={styles.footer}>{footer}</p>
      </main>
    </div>
  )
}
