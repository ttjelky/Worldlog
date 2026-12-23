import { CHAPTERS } from '../landingData'
import styles from './Chronicle.module.css'

export default function Chronicle() {
  return (
    <section className={styles.chronicle}>
      <h2>Історія, яку є кому переказати</h2>
      <p>Події складаються в розділи. Зникнення, перемоги й вибухи лишаються на своїх днях.</p>
      {CHAPTERS.map((chapter) => (
        <div key={chapter.name} className={styles.chapter}>
          <h3>{chapter.name}</h3>
          <ol>
            {chapter.events.map((event) => (
              <li key={event.day}>
                <span className={styles.day}>День {event.day}</span>
                <span className={styles.event}>{event.text}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  )
}
