import styles from './Logo.module.css'

/** Напис WORLD LOG. Малюнок є маскою, тож логотип бере колір тексту навколо. */
export default function Logo({ className = '' }) {
  return <span role="img" aria-label="WorldLog" className={`${styles.root} ${className}`} />
}
