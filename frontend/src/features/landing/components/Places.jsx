import { useState } from 'react'
import { PLACES } from '../landingData'
import styles from './Places.module.css'

const signed = (n) => String(n).replace('-', '−')

export default function Places() {
  const [active, setActive] = useState(0)
  return (
    <section className={styles.places}>
      <div className={styles.text}>
        <h2>Знай, де що стоїть</h2>
        <p>
          Записуй координати, додавай скріншоти й нотатку. Через місяць не доведеться згадувати, за
          яким пагорбом портал.
        </p>
        <ul>
          {PLACES.map((place, i) => (
            <li key={place.name}>
              <button
                type="button"
                aria-pressed={i === active}
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
              >
                <span>{place.name}</span>
                <span className={styles.coords}>{place.coords.map(signed).join(' ')}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <figure className={styles.view}>
        {PLACES.map((place, i) => (
          <img
            key={place.name}
            src={place.image}
            alt=""
            loading="lazy"
            className={i === active ? styles.shown : ''}
          />
        ))}
        <figcaption aria-live="polite">{PLACES[active].note}</figcaption>
      </figure>
    </section>
  )
}
