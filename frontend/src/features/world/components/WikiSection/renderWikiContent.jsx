import LocationBadgeText from '../shared/LocationBadgeText'
import styles from './WikiSection.module.css'

export default function renderWikiContent(text, titleIndex, onOpen, onCreateMissing, locCtx) {
  if (!text) return null
  const lines = text.split('\n')
  return lines.map((line, i) => {
    const parts = line.split(/(\[\[(?:wiki:)?[^\]]+\]\])/g)
    return (
      <span key={i}>
        {parts.map((part, j) => {
          const m = part.match(/^\[\[(?:wiki:)?([^\]|]+)(?:\|([^\]]+))?\]\]$/)
          if (m) {
            const title = m[1].trim()
            const displayLabel = (m[2] || m[1]).trim()
            const target = titleIndex.get(title.toLowerCase())
            const missing = !target && onCreateMissing
            return (
              <span
                key={j}
                className={target ? styles.pageDetailLink : styles.pageDetailLinkBroken}
                role="button"
                tabIndex={0}
                title={missing ? `Створити сторінку «${title}»` : `Відкрити «${title}»`}
                onClick={(e) => {
                  e.stopPropagation()
                  if (target) onOpen?.(target)
                  else onCreateMissing?.(title)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    if (target) onOpen?.(target)
                    else onCreateMissing?.(title)
                  }
                }}
              >
                {displayLabel}
              </span>
            )
          }
          if (locCtx?.worldId && part) {
            return (
              <LocationBadgeText
                key={j}
                text={part}
                worldId={locCtx.worldId}
                locations={locCtx.locations}
                small
              />
            )
          }
          return part
        })}
        {i < lines.length - 1 && <br />}
      </span>
    )
  })
}
