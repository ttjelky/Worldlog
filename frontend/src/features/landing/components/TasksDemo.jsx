import { useState } from 'react'
import { TASKS } from '../landingData'
import styles from './TasksDemo.module.css'

export default function TasksDemo() {
  const [done, setDone] = useState(['house'])
  const toggle = (id) =>
    setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  const all = done.length === TASKS.length

  return (
    <div className={styles.tasks}>
      <ul aria-label="Приклад списку задач">
        {TASKS.map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={done.includes(task.id)}
                onChange={() => toggle(task.id)}
              />
              <span className={styles.name}>{task.title}</span>
              <span className={styles.meta}>{task.meta}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className={styles.foot}>
        <div className={styles.bar} aria-hidden="true">
          <span style={{ width: `${(done.length / TASKS.length) * 100}%` }} />
        </div>
        <p aria-live="polite">
          {all ? 'Усе зроблено, можна спати' : `Зроблено ${done.length} з ${TASKS.length}`}
        </p>
      </div>
    </div>
  )
}
