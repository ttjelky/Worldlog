import { Link } from 'react-router-dom'
import Logo from '../../../shared/components/Logo/Logo'
import Scene from '../../../shared/components/Scene/Scene'
import styles from './Hero.module.css'

export default function Hero({ loggedIn, onStart }) {
  return (
    <section className={styles.hero} id="top" aria-label="WorldLog">
      <span className={styles.sun} aria-hidden="true" />
      <header className={styles.header}>
        <Logo size="sm" plain />
        <Link to={loggedIn ? '/app' : '/login'}>{loggedIn ? 'Мої світи' : 'Увійти'}</Link>
      </header>
      <div className={styles.copy}>
        <h1>Запиши свій світ</h1>
        <p>
          Де стоїть база, що ще добудувати і хто підірвав склад. WorldLog веде літопис вашого світу
          Minecraft, поки ви граєте.
        </p>
        <button type="button" onClick={onStart}>
          {loggedIn ? 'Відкрити мої світи' : 'Створити світ'}
        </button>
      </div>
      <Scene time="morning" className={styles.scene} />
    </section>
  )
}
