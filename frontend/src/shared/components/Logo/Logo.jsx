import { Globe } from '../PixelIcon/icons'
import styles from './Logo.module.css'

export default function Logo({ onClick, className = '', size = 'md' }) {
  const rootClass = [
    styles.root,
    styles[size],
    onClick && styles.rootInteractive,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      <span className={styles.emblem} aria-hidden="true">
        <Globe size={size === 'lg' ? 18 : 16} />
      </span>
      <span className={styles.wordmark}>WORLDLOG</span>
    </>
  )

  if (onClick) {
    return (
      <button type="button" className={rootClass} onClick={onClick} aria-label="WorldLog">
        {content}
      </button>
    )
  }

  return <span className={rootClass}>{content}</span>
}
