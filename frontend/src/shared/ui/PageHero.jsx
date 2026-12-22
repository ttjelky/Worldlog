import styles from './PageHero.module.css'

/**
 * Full-bleed Atmospheric Hero — фірмовий верхній блок WorldLog 2.0
 * (0 0 32px 32px, плавне градієнтне злиття обкладинки з фоном, Minecraft Ten,
 *  напівпрозорі stat-плитки та слоти для метаданих/дій).
 */
export function PageHero({
  eyebrow,
  title,
  subtitle,
  coverUrl,
  coverAlt = '',
  accent = 'var(--wl-hero-bg, #4e4a44)',
  chips,
  actions,
  stats,
  children,
  compact = false,
  className = '',
}) {
  return (
    <section
      className={`${styles.hero} ${compact ? styles.compact : ''} ${!coverUrl ? styles.noCover : ''} ${className}`}
      style={{ '--hero-accent': accent }}
    >
      <div className={styles.inner}>
        <div className={styles.main}>
          <div className={styles.headerRow}>
            <div>
              {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
              {title && <h1 className={styles.title}>{title}</h1>}
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            {actions && <div className={styles.actions}>{actions}</div>}
          </div>
          {chips && <div className={styles.chips}>{chips}</div>}
          {children}
          {stats?.length > 0 && (
            <div className={styles.stats} style={{ '--stat-cols': Math.min(stats.length, 4) }}>
              {stats.map((s) => (
                <div key={s.label} className={styles.statTile}>
                  <span className={styles.statValue}>{s.value}</span>
                  <span className={styles.statLabel}>{s.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {coverUrl && (
          <div className={styles.coverWrap} aria-hidden="true">
            <img src={coverUrl} alt={coverAlt} className={styles.coverImg} />
          </div>
        )}
      </div>
    </section>
  )
}
