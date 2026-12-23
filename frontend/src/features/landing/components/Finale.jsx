import Scene from '../../../shared/components/Scene/Scene'
import { EVERYTHING } from '../../../shared/components/Scene/terrain'
import styles from './Finale.module.css'

export default function Finale({ loggedIn, onStart }) {
  return (
    <>
      <section className={styles.finale}>
        <span className={styles.moon} aria-hidden="true" />
        <div className={styles.copy}>
          <h2>А в тебе який день?</h2>
          <p>Почни записувати сьогодні. Перший світ створюється за хвилину.</p>
          <button type="button" onClick={onStart}>
            {loggedIn ? 'Відкрити мої світи' : 'Створити світ'}
          </button>
        </div>
        <Scene time="night" built={EVERYTHING} className={styles.scene} />
      </section>
      <footer className={styles.footer}>
        <span>
          © {new Date().getFullYear()} DiJital. Неофіційний проєкт, не повʼязаний із Mojang.
        </span>
        <a href="https://github.com/ttjelky/Worldlog" target="_blank" rel="noreferrer">
          Код на GitHub
        </a>
      </footer>
    </>
  )
}
