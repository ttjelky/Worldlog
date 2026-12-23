import { useEffect, useRef, useState } from 'react'
import { LAST_DAY, dayAt, isNight } from '../dayPill'
import styles from './DayPill.module.css'

/** Поки гортаєш, у світі минають дні. Заодно кнопка старту завжди під рукою. */
export default function DayPill({ label, onStart }) {
  const [progress, setProgress] = useState(0)
  const frame = useRef(0)

  useEffect(() => {
    const read = () => {
      frame.current = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0)
    }
    const onScroll = () => {
      if (!frame.current) frame.current = requestAnimationFrame(read)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame.current)
    }
  }, [])

  const day = dayAt(progress)
  // На першому й останньому екрані є своя велика кнопка
  const visible = day > 12 && day < LAST_DAY - 20
  return (
    <div className={`${styles.pill} ${visible ? styles.visible : ''}`} inert={!visible}>
      <span className={`${styles.orb} ${isNight(day) ? styles.moon : ''}`} aria-hidden="true" />
      <span className={styles.day}>День {day}</span>
      <button type="button" onClick={onStart}>
        {label}
      </button>
    </div>
  )
}
