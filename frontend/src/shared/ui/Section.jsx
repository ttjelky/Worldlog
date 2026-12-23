import styles from './Section.module.css'

/** Розділ сторінки: піксельна іконка, заголовок Minecraft 1.1 і дії праворуч. */
export function Section({ id, icon: Icon, title, actions, children }) {
  return (
    <section id={id} className={styles.section} aria-label={title}>
      <div className={styles.header}>
        <h2 className={styles.title}>
          {Icon && (
            <span className={styles.icon} aria-hidden="true">
              <Icon size={20} />
            </span>
          )}
          {title}
        </h2>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {children}
    </section>
  )
}

/** Порожній стан: один рядок тексту і, за потреби, дія. */
export function EmptyNote({ children, action }) {
  return (
    <div className={styles.empty}>
      <span className={styles.chest} aria-hidden="true" />
      <p>{children}</p>
      {action}
    </div>
  )
}
