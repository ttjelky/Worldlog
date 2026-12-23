import InventoryIcon from '@mui/icons-material/Inventory2Outlined'
import styles from './Section.module.css'

/** Розділ сторінки: іконка, заголовок Minecraft 1.1 і дії праворуч. */
export function Section({ id, icon: Icon, title, actions, children }) {
  return (
    <section id={id} className={styles.section} aria-label={title}>
      <div className={styles.header}>
        <h2 className={styles.title}>
          {Icon && (
            <span className={styles.icon} aria-hidden="true">
              <Icon />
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
      <InventoryIcon fontSize="small" className={styles.chest} aria-hidden="true" />
      <p>{children}</p>
      {action}
    </div>
  )
}
