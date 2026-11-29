import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import { auth } from '../../../../api'
import Reveal from '../Reveal/Reveal'
import styles from './FinalCTA.module.css'

export default function FinalCTA({ onStart }) {
  const loggedIn = auth.isAuthenticated()
  return (
    <section className={styles.section}>
      <div className={styles.inner}>
        <Reveal>
          <div className={styles.card}>
            <h2 className={styles.heading}>Створи паспорт для свого світу</h2>
            <p className={styles.desc}>
              Безкоштовно, без реклами, за хвилину. Приєднуйся до гравців, які документують свої
              пригоди.
            </p>
            <button onClick={onStart} className={styles.ctaBtn}>
              {loggedIn ? 'Відкрити кабінет' : 'Створити перший світ'}
              <ArrowForwardIcon style={{ fontSize: 18, marginLeft: 4 }} />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
