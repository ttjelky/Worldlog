import { CHAPTERS } from '../landingData'
import styles from './HistoryDemo.module.css'

export default function HistoryDemo() {
  return (
    <div className={styles.history}>
      {CHAPTERS.map((chapter) => (
        <div key={chapter.name}>
          <h4>{chapter.name}</h4>
          <ol>
            {chapter.events.map((event) => (
              <li key={event.day}>
                <span className={styles.day}>
                  <b>{event.day}</b>
                  день
                </span>
                <span>{event.text}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}
