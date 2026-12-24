import { QUESTIONS } from '../landingData'
import styles from './Questions.module.css'

export default function Questions() {
  return (
    <section className={styles.questions} aria-labelledby="questions-title">
      <h2 id="questions-title">Питають перед стартом</h2>
      <dl>
        {QUESTIONS.map(({ q, a }) => (
          <div key={q}>
            <dt>{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
