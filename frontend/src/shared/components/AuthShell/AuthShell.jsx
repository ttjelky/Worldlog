import { Link } from 'react-router-dom'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import Logo from '../Logo/Logo'
import styles from './AuthShell.module.css'

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className={styles.root}>
      <div className={styles.splitCard}>
        <aside className={styles.visualPane} aria-hidden="true">
          <img src="/world-covers/deep-portal.jpg" alt="" className={styles.visualImg} />
          <div className={styles.visualOverlay}>
            <Logo size="md" className={styles.visualLogo} />
            <div className={styles.visualCopy}>
              <h2 className={styles.visualTitle}>Літопис твоїх світів</h2>
            </div>
          </div>
        </aside>

        <div className={styles.paper}>
          <Link to="/" className={styles.backBtn}>
            <ArrowBackIcon fontSize="small" />
            На головну
          </Link>
          <div className={styles.mobileLogo}>
            <Logo size="sm" />
          </div>
          <h4 className={styles.title}>{title}</h4>
          <p className={styles.subtitle}>{subtitle}</p>
          {children}
          {footer && <div className={styles.footer}>{footer}</div>}
        </div>
      </div>
    </div>
  )
}
