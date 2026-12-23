import { QUESTIONS } from '../landingData'
import styles from './Questions.module.css'

export default function Questions() {
  return (
    <section className={styles.questions}>
      <h2>Питають перед стартом</h2>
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
