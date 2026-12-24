import { useState } from 'react'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import styles from './NotesSection.module.css'

// Теги в режимі редагування: бейджики з хрестиком для видалення
// та кнопка «+» для додавання нового.
export default function TagsEditor({ tags, onAdd, onRemove }) {
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')

  // Після Enter поле лишається: теги часто додають по кілька
  const commit = ({ stay = false } = {}) => {
    const parts = draft
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    if (parts.length > 0) onAdd(parts)
    setDraft('')
    setAdding(stay && parts.length > 0)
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
              commit({ stay: true })
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              cancel()
            }
          }}
          onBlur={() => commit()}
        />
      ) : (
        <button type="button" className={styles.addTagBtn} onClick={() => setAdding(true)}>
          <AddIcon sx={{ fontSize: 16 }} />
          Додати тег
        </button>
      )}
    </div>
  )
}
