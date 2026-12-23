import AddIcon from '@mui/icons-material/Add'
import styles from './NewWorldTile.module.css'

/** Перша плитка сітки: ще не відкритий світ у тумані, що проступає при наведенні. */
export default function NewWorldTile({ onClick }) {
  return (
    <button type="button" className={styles.tile} onClick={onClick}>
      <span className={styles.scene} aria-hidden="true">
        <img src="/world-covers/rainy-towers.jpg" alt="" loading="lazy" decoding="async" />
      </span>
      <span className={styles.text}>
        <strong>Новий світ</strong>
        <span>Почни нову історію</span>
      </span>
      <span className={styles.plus} aria-hidden="true">
        <AddIcon />
      </span>
    </button>
  )
}
