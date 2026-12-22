import { useState } from 'react'
import { Add as AddIcon, Close as CloseIcon } from '../../../../shared/components/PixelIcon/icons'
import styles from './NotesSection.module.css'

// Теги в режимі редагування: бейджики з хрестиком для видалення
// та кнопка «+» для додавання нового.
export default function TagsEditor({ tags, onAdd, onRemove }) {
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')

  const commit = () => {
    const parts = draft
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    if (parts.length > 0) onAdd(parts)
    setDraft('')
    setAdding(false)
  }
  const cancel = () => {
    setDraft('')
    setAdding(false)
  }

  return (
    <div className={styles.editTags}>
      {tags.map((tag) => (
        <span key={tag} className={styles.editTag}>
          {tag}
          <button
            type="button"
            className={styles.tagRemove}
            aria-label={`Видалити тег «${tag}»`}
            onClick={() => onRemove(tag)}
          >
            <CloseIcon sx={{ fontSize: 16 }} />
          </button>
        </span>
      ))}
      {adding ? (
        <input
          type="text"
          className={styles.tagInput}
          aria-label="Новий тег"
          placeholder="Назва тега…"
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.stopPropagation()
              commit()
            } else if (e.key === 'Escape') {
              e.stopPropagation()
              cancel()
            }
          }}
          onBlur={commit}
        />
      ) : (
        <button
          type="button"
          className={styles.addTagBtn}
          aria-label="Додати тег"
          title="Додати тег"
          onClick={() => setAdding(true)}
        >
          <AddIcon sx={{ fontSize: 16 }} />
        </button>
      )}
    </div>
  )
}
