import LocationBadgeText from '../shared/LocationBadgeText'
import sharedStyles from '../shared/section.module.css'
import { fmtHistoryDate, typeColors } from './historyMeta'
import styles from './HistorySection.module.css'

// Згорнутий вигляд картки «Історія»: поточний розділ і останні події.
export default function HistoryMiniCover({ isEmpty, anchor, latest, worldId, locations, onOpen }) {
  return (
    <div className={styles.miniCover}>
      {isEmpty ? (
        <p className={sharedStyles.emptyMsg}>Літопис порожній. Зафіксуй першу подію світу.</p>
      ) : (
        <>
          {anchor && (
            <div className={styles.noneDivider}>
              <span>{anchor}</span>
            </div>
          )}
          <div className={styles.miniList}>
            {latest.map((h) => {
              const color = typeColors[h.event_type] || typeColors.other
              return (
                <div
                  key={h.id}
                  className={styles.miniRow}
                  role="button"
                  tabIndex={0}
                  style={{ cursor: 'pointer' }}
                  onClick={onOpen}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onOpen()
                    }
                  }}
                >
                  <span className={styles.miniDot} style={{ background: color }} />
                  <span className={styles.miniDate}>{fmtHistoryDate(h.date).slice(0, 5)}</span>
                  <span className={styles.miniTitle}>
                    <LocationBadgeText text={h.title} worldId={worldId} locations={locations} />
                  </span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
