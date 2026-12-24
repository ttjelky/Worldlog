import { Fragment } from 'react'
import LocationBadgeText from './LocationBadgeText'

/**
 * Легкий безпечний Markdown-рендерер (без dangerouslySetInnerHTML).
 * Підтримує: # / ## / ### заголовки, списки (- / *), чеклисти (- [ ] / - [x]),
 * цитати (> ), **жирний**, *курсив*, `код`, [[Вікі-посилання]] (через renderText)
 * та автоматичні бейджі локацій через LocationBadgeText.
 */
function renderInline(text, keyPrefix, { worldId, locations, renderText }) {
  if (!text) return null
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  const parts = []
  let last = 0
  let idx = 0
  for (const m of text.matchAll(pattern)) {
    const start = m.index
    if (start > last) {
      const chunk = text.slice(last, start)
      parts.push(
        <Fragment key={`${keyPrefix}-t-${idx++}`}>
          {renderText ? (
            renderText(chunk, `${keyPrefix}-rt-${idx}`)
          ) : (
            <LocationBadgeText text={chunk} worldId={worldId} locations={locations} small />
          )}
        </Fragment>,
      )
    }
    const token = m[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`${keyPrefix}-b-${idx++}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={`${keyPrefix}-i-${idx++}`}>{token.slice(1, -1)}</em>)
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          style={{
            padding: '1px 5px',
            borderRadius: 5,
            background: 'var(--card-tile)',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '0.9em',
          }}
        >
          {token.slice(1, -1)}
        </code>,
      )
    }
    last = start + token.length
  }
  if (last < text.length) {
    const tail = text.slice(last)
    parts.push(
      <Fragment key={`${keyPrefix}-e-${idx++}`}>
        {renderText ? (
          renderText(tail, `${keyPrefix}-re-${idx}`)
        ) : (
          <LocationBadgeText text={tail} worldId={worldId} locations={locations} small />
        )}
      </Fragment>,
    )
  }
  return parts
}

export default function MarkdownText({
  text,
  worldId,
  locations,
  renderText = null,
  className = '',
}) {
  if (!text) return null
  const lines = String(text).split('\n')
  const blocks = []
  let listItems = []
  let listKey = 0

  const flushList = () => {
    if (listItems.length === 0) return
    blocks.push(
      <ul
        key={`ul-${listKey++}`}
        style={{
          margin: '6px 0',
          paddingLeft: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        {listItems}
      </ul>,
    )
    listItems = []
  }

  lines.forEach((rawLine, i) => {
    const line = rawLine.trimEnd()
    const trimmed = line.trim()

    if (!trimmed) {
      flushList()
      blocks.push(<div key={`sp-${i}`} data-line={i} style={{ height: 8 }} />)
      return
    }

    const checkMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/)
    if (checkMatch) {
      const checked = checkMatch[1].toLowerCase() === 'x'
      listItems.push(
        <li
          key={`li-${i}`}
          data-line={i}
          style={{
            listStyle: 'none',
            marginLeft: -16,
            display: 'flex',
            gap: 6,
            alignItems: 'baseline',
          }}
        >
          <span aria-hidden="true" style={{ opacity: checked ? 0.9 : 0.45 }}>
            {checked ? '☑' : '☐'}
          </span>
          <span style={checked ? { textDecoration: 'line-through', opacity: 0.7 } : undefined}>
            {renderInline(checkMatch[2], `chk-${i}`, { worldId, locations, renderText })}
          </span>
        </li>,
      )
      return
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/)
    if (bulletMatch) {
      listItems.push(
        <li key={`li-${i}`} data-line={i}>
          {renderInline(bulletMatch[1], `bul-${i}`, { worldId, locations, renderText })}
        </li>,
      )
      return
    }

    flushList()

    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h5
          key={`h3-${i}`}
          data-line={i}
          style={{ margin: '10px 0 4px', fontSize: 15, fontWeight: 600 }}
        >
          {renderInline(trimmed.slice(4), `h3-${i}`, { worldId, locations, renderText })}
        </h5>,
      )
      return
    }
    if (trimmed.startsWith('## ')) {
      blocks.push(
        <h4
          key={`h2-${i}`}
          data-line={i}
          style={{ margin: '12px 0 4px', fontSize: 17, fontWeight: 600 }}
        >
          {renderInline(trimmed.slice(3), `h2-${i}`, { worldId, locations, renderText })}
        </h4>,
      )
      return
    }
    if (trimmed.startsWith('# ')) {
      blocks.push(
        <h3
          key={`h1-${i}`}
          data-line={i}
          style={{ margin: '14px 0 6px', fontSize: 20, fontWeight: 600 }}
        >
          {renderInline(trimmed.slice(2), `h1-${i}`, { worldId, locations, renderText })}
        </h3>,
      )
      return
    }
    if (trimmed.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          data-line={i}
          style={{
            margin: '6px 0',
            padding: '4px 12px',
            borderLeft: '3px solid var(--accent)',
            opacity: 0.85,
          }}
        >
          {renderInline(trimmed.slice(2), `bq-${i}`, { worldId, locations, renderText })}
        </blockquote>,
      )
      return
    }

    blocks.push(
      <p key={`p-${i}`} data-line={i} style={{ margin: '0 0 6px' }}>
        {renderInline(line, `p-${i}`, { worldId, locations, renderText })}
      </p>,
    )
  })

  flushList()

  return <div className={className}>{blocks}</div>
}
