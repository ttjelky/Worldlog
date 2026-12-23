import styles from './PageHero.module.css'

/**
 * Обкладинка від краю до краю, що внизу переходить у суцільний колір із текстом.
 * aside: список праворуч (на телефоні під текстом). compact: нижчий варіант.
 */
export function PageHero({ cover, color, label, title, longTitle, compact, aside, children }) {
  return (
    <section
      className={`${styles.hero} ${compact ? styles.compact : ''}`}
      style={{ '--hero-color': color }}
      aria-label={label}
    >
      <img className={styles.cover} src={cover} alt="" />
      <div className={styles.band}>
        <div className={styles.inner}>
          <div className={styles.main}>
            <h1
              className={title ? `${styles.title} ${longTitle ? styles.longTitle : ''}` : 'sr-only'}
            >
              {title || label}
            </h1>
            {children}
          </div>
          {aside}
        </div>
      </div>
    </section>
  )
}
