import sharedStyles from '../shared/section.module.css'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import styles from './NotesSection.module.css'
import { NOTE_COLORS, parseTags, titleTextStyle, contentTextStyle, cleanTitle } from './noteMeta'
import TagsEditor from './TagsEditor'

export default function NoteEditor({
  worldId,
  accent,
  form,
  setForm,
  saving,
  isNew,
  onSave,
  onCancel,
}) {
  const canSave = cleanTitle(form.title).length > 0 && !saving
  const submit = (e) => {
    e.preventDefault()
    if (canSave) onSave()
  }
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (canSave) onSave()
    }
  }

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <form onSubmit={submit} onKeyDown={onKeyDown} className={styles.editorForm}>
        <div className={styles.detailsHead}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Назва нотатки"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            autoFocus
            placeholder="Назва"
            editableStyle={titleTextStyle}
          />
        </div>
        <TagsEditor
          tags={parseTags(form.tags)}
          onAdd={(parts) =>
            setForm((f) => {
              const next = [...parseTags(f.tags)]
              for (const p of parts) if (!next.includes(p)) next.push(p)
              return { ...f, tags: next.join(', ') }
            })
          }
          onRemove={(tag) =>
            setForm((f) => ({
              ...f,
              tags: parseTags(f.tags)
                .filter((t) => t !== tag)
                .join(', '),
            }))
          }
        />
        <div className={styles.colorRow} role="group" aria-label="Колір нотатки">
          {NOTE_COLORS.map((c) => (
            <button
              key={c.value || 'none'}
              type="button"
              className={`${styles.colorSwatch} ${(form.color || '') === c.value ? styles.colorSwatchActive : ''}`}
              style={c.value ? { background: c.value } : undefined}
              title={c.label}
              aria-label={c.label}
              aria-pressed={(form.color || '') === c.value}
              onClick={() => setForm((f) => ({ ...f, color: c.value }))}
            />
          ))}
        </div>
        <div className={styles.editorBody}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Зміст нотатки"
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            multiline
            minRows={6}
            placeholder="Почніть писати…"
            editableStyle={contentTextStyle}
          />
        </div>
        <div className={styles.editorFooter}>
          <span className={styles.editorHint}>Ctrl + Enter — зберегти</span>
          <span className={styles.editorActions}>
            <button type="button" className={styles.cancelBtn} onClick={onCancel}>
              Скасувати
            </button>
            <button type="submit" className={styles.saveBtn} disabled={!canSave}>
              {saving ? 'Збереження…' : isNew ? 'Створити' : 'Зберегти'}
            </button>
          </span>
        </div>
      </form>
    </div>
  )
}
