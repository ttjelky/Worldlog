import { auth } from '../../api'
import BuildTogether from './components/BuildTogether'
import Biomes from './components/Biomes'
import Chronicle from './components/Chronicle'
import DayPill from './components/DayPill'
import Finale from './components/Finale'
import Hero from './components/Hero'
import Places from './components/Places'
import Questions from './components/Questions'
import WikiBook from './components/WikiBook'
import styles from './Landing.module.css'

/** Один краєвид від порожнього ранку першого дня до нічного селища на 285-й. */
export default function Landing({ onStart }) {
  const loggedIn = auth.isAuthenticated()
  return (
    <div className={styles.page}>
      <main id="main-content">
        <Hero loggedIn={loggedIn} onStart={onStart} />
        <Places />
        <Biomes />
        <BuildTogether />
        <Chronicle />
        <WikiBook />
        <Questions />
        <Finale loggedIn={loggedIn} onStart={onStart} />
      </main>
      <DayPill label={loggedIn ? 'Мої світи' : 'Створити світ'} onStart={onStart} />
    </div>
  )
}
