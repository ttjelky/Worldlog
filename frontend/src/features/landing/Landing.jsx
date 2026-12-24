import { useState } from 'react'
import { auth } from '../../api'
import Board from './components/Board'
import Finale from './components/Finale'
import Hero from './components/Hero'
import Questions from './components/Questions'
import WikiBook from './components/WikiBook'
import { FIRST_BIOME, biomeVars } from './landingThemes'
import styles from './Landing.module.css'

/** Лендінг виглядає як сторінка світу, і вибраний біом так само перефарбовує його весь. */
export default function Landing({ onStart }) {
  const [biome, setBiome] = useState(FIRST_BIOME)
  const loggedIn = auth.isAuthenticated()
  const startLabel = loggedIn ? 'Відкрити мої світи' : 'Створити світ'
  return (
    <div className={styles.page} style={biomeVars(biome)}>
      <Hero
        biome={biome}
        onBiome={setBiome}
        loggedIn={loggedIn}
        startLabel={startLabel}
        onStart={onStart}
      />
      <main id="main-content">
        <Board />
        <WikiBook />
        <Questions />
      </main>
      <Finale biome={biome} startLabel={startLabel} onStart={onStart} />
    </div>
  )
}
