import styles from './Board.module.css'

export default function BoardCard({ icon: Icon, title, text, className = '', children }) {
  return (
    <article className={`${styles.card} ${className}`}>
      <h3>
        <span className={styles.badge} aria-hidden="true">
          <Icon fontSize="small" />
        </span>
        {title}
      </h3>
      <p className={styles.text}>{text}</p>
      {children}
    </article>
  )
}
