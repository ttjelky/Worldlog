import { useState } from 'react'
import { PLACES } from '../landingData'
import styles from './PlacesDemo.module.css'

const signed = (n) => String(n).replace('-', '−')

export default function PlacesDemo() {
  const [active, setActive] = useState(0)
  return (
    <div className={styles.places}>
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
      <ul>
        {PLACES.map((place, i) => (
          <li key={place.name}>
            <button type="button" aria-pressed={i === active} onClick={() => setActive(i)}>
              <span className={styles.name}>{place.name}</span>
              <span className={styles.coords}>{place.coords.map(signed).join(' ')}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
