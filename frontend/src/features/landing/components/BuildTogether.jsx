import { useState } from 'react'
import Scene from '../../../shared/components/Scene/Scene'
import { TASKS } from '../landingData'
import styles from './BuildTogether.module.css'

/** Справжній список задач: кожна галочка щось будує в краєвиді під ним. */
export default function BuildTogether() {
  const [done, setDone] = useState(['house'])
  const toggle = (id) =>
    setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  return (
    <section className={styles.build}>
      <div className={styles.inner}>
        <div className={styles.text}>
          <h2>Відмічай, і світ росте</h2>
          <p>
            Спільний список задач із пріоритетами й строками. Постав галочку і подивись униз, що
            зміниться.
          </p>
        </div>
        <ul className={styles.tasks} aria-label="Приклад списку задач">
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
      </div>
      <Scene time="sunset" built={done} className={styles.scene} />
    </section>
  )
}
