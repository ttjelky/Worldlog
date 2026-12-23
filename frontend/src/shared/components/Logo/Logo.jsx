import styles from './Logo.module.css'

/**
 * Знак і назва. Знак: розгорнута книга, обкладинка й корінець якої складають W.
 * Сітка 14×14, тож розмір знака має бути кратним 14. Кольорова версія: public/favicon.svg.
 * plain: назва шрифтом інтерфейсу, для навбару застосунку.
 */
export default function Logo({ className = '', size = 'md', plain = false }) {
  return (
    <span className={`${styles.root} ${styles[size]} ${className}`}>
      <svg
        className={styles.emblem}
        viewBox="0 -1 14 14"
        fill="currentColor"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path d="M0 0h2v9h2v1h2V2h2v8h2V9h2V0h2v10h-1v1h-1v1H8v-1H6v1H2v-1H1v-1H0z" />
        <path opacity="0.42" d="M2 1h3v1h1v8H4V9H2zM9 1h3v8h-2v1H8V2h1z" />
      </svg>
      <span className={plain ? styles.plain : styles.wordmark}>WorldLog</span>
    </span>
  )
}
