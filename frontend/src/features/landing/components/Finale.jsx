import cta from './cta.module.css'
import styles from './Finale.module.css'

/** Низ сторінки повторює шапку світу: колір біому ліворуч, обкладинка праворуч. */
export default function Finale({ biome, startLabel, onStart }) {
  return (
    <footer className={styles.finale}>
      <img key={biome.id} className={styles.cover} src={biome.image} alt="" loading="lazy" />
      <div className={styles.copy}>
        <h2>А в тебе який день?</h2>
        <p>Почни записувати сьогодні. Перший світ створюється за хвилину.</p>
        <button type="button" className={cta.start} onClick={onStart}>
          {startLabel}
        </button>
      </div>
      <div className={styles.legal}>
        <span>
          © {new Date().getFullYear()} WorldLog. Неофіційний проєкт, не повʼязаний із Mojang.
        </span>
        <a href="https://github.com/ttjelky/Worldlog" target="_blank" rel="noreferrer">
          Код на GitHub
        </a>
      </div>
    </footer>
  )
}
