import styles from './TonalCard.module.css'

/**
 * TonalCard — M3 Expressive картка WorldLog 2.0 (28px радіус, м'яка тонована поверхня).
 */
export function TonalCard({ children, className = '', parchment = false, id }) {
  return (
    <section
      id={id}
      className={`${styles.card} ${parchment ? styles.parchment : ''} ${className}`}
    >
      {children}
    </section>
  )
}

/**
 * SectionHeader — фірмова шапка секції (36×36 тонований бейдж + 16×16 піксельна іконка +
 * заголовок Minecraft 1.1 + pill-лічильник + слот для дій справа).
 */
export function SectionHeader({ icon: Icon, title, count, actions, className = '' }) {
  return (
    <div className={`${styles.header} ${className}`}>
      <div className={styles.titleGroup}>
        {Icon && (
          <span className={styles.iconBadge} aria-hidden="true">
            <Icon size={16} />
          </span>
        )}
        <h2 className={styles.title}>{title}</h2>
        {count !== undefined && count !== null && (
          <span className={styles.count}>{count}</span>
        )}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  )
}

/**
 * EmptyState — фірмовий стан порожнечі з піксельною скринею (empty-chest.svg).
 */
export function EmptyState({ message, action, className = '' }) {
  return (
    <div className={`${styles.empty} ${className}`}>
      <div className={styles.emptyRow}>
        <span className={styles.emptyChest} aria-hidden="true" />
        <p className={styles.emptyText}>{message}</p>
      </div>
      {action && <div className={styles.emptyAction}>{action}</div>}
    </div>
  )
}
