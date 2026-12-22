import { useMemo } from 'react'
import { categoryLabel, useLocations } from './locationData'
import { segmentLocationText } from './locationSegments'
import { useLocationViewer } from './locationViewerContext'
import styles from './LocationBadgeText.module.css'

/**
 * Рендерить вільний текст (todo, нотатки, планер тощо), перетворюючи назви
 * локацій світу на клікабельні бейджі. Клік по бейджу відкриває локацію
 * на весь екран.
 *
 * props:
 *  - text: рядок зі збереженого поля
 *  - worldId: світ (для отримання локацій, якщо не передано locations)
 *  - locations: готовий список локацій (необов'язково, економить запит)
 */
export default function LocationBadgeText({
  text,
  worldId,
  locations: locationsProp,
  className,
  small,
}) {
  const { data: fetchedLocations = [] } = useLocations(worldId)
  const locations = locationsProp ?? fetchedLocations
  const { openLocation } = useLocationViewer()

  const segments = useMemo(() => {
    if (!text) return null
    return segmentLocationText(text, locations)
  }, [text, locations])

  if (!segments) return null
  if (!segments.some((s) => s.type === 'loc')) {
    return <span className={className}>{text}</span>
  }

  return (
    <span className={`${styles.root} ${className || ''}`}>
      {segments.map((seg, i) =>
        seg.type === 'loc' ? (
          <button
            key={i}
            type="button"
            className={`${styles.badge} ${small ? styles.badgeSmall : ''}`}
            title={`Відкрити локацію «${seg.value}» (${categoryLabel(seg.location?.category)})`}
            onClick={(e) => {
              e.stopPropagation()
              if (seg.location) openLocation(seg.location)
            }}
          >
            {seg.value}
          </button>
        ) : (
          <span key={i}>{seg.value}</span>
        ),
      )}
    </span>
  )
}
