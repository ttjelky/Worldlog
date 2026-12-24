import { Link } from 'react-router-dom'
import Logo from '../../../shared/components/Logo/Logo'
import BiomePicker from './BiomePicker'
import cta from './cta.module.css'
import styles from './Hero.module.css'

export default function Hero({ biome, onBiome, loggedIn, startLabel, onStart }) {
  return (
    <header className={styles.hero}>
      {/* key: нова обкладинка проявляється з кольору біому */}
      <img key={biome.id} className={styles.cover} src={biome.image} alt="" />
      <div className={styles.nav}>
        <Logo size="sm" />
        <Link className={styles.enter} to={loggedIn ? '/app' : '/login'}>
          {loggedIn ? 'Мої світи' : 'Увійти'}
        </Link>
      </div>
      <div className={styles.band}>
        <div className={styles.copy}>
          <h1>Запиши свій світ</h1>
          <p>
            Де стоїть база, що ще добудувати і хто підірвав склад. WorldLog веде літопис вашого
            світу Minecraft, поки ви граєте.
          </p>
          <button type="button" className={cta.start} onClick={onStart}>
            {startLabel}
          </button>
        </div>
        <BiomePicker value={biome} onChange={onBiome} />
      </div>
    </header>
  )
}
