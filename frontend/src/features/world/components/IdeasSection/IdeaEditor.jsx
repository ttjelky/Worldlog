import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { AutoOpen } from '../shared/ExpandableCard'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import { cleanIdeaTitle, ideaStatus } from './IdeaDetails'
import styles from './IdeasSection.module.css'

const titleTextStyle = {
  fontSize: 'clamp(24px, 4vw, 36px)',
  fontWeight: 500,
  letterSpacing: '-0.03em',
  lineHeight: 1.15,
  color: 'var(--card-ink)',
}

const contentTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'var(--card-muted)',
}

export default function IdeaEditor({
  worldId,
  accent,
  form,
  setForm,
  saving,
  isNew,
  onSave,
  onCancel,
}) {
  const canSave = cleanIdeaTitle(form.title).length > 0 && !saving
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
            label="Назва ідеї"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            autoFocus
            placeholder="Назва"
            editableStyle={titleTextStyle}
          />
        </div>
        <div className={styles.editorBody}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Опис ідеї"
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            multiline
            minRows={5}
            placeholder="Опиши ідею…"
            editableStyle={contentTextStyle}
          />
        </div>

        <div className={styles.statusSeg} role="group" aria-label="Статус ідеї">
          {Object.entries(ideaStatus).map(([value, [color, label]]) => (
            <button
              key={value}
              type="button"
              aria-pressed={form.status === value}
              className={`${styles.statusFilterChip} ${
                form.status === value ? styles.statusFilterChipActive : ''
              }`}
              onClick={() => setForm((f) => ({ ...f, status: value }))}
            >
              <span className={styles.statusDot} style={{ background: color }} />
              {label}
            </button>
          ))}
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

export function NewIdeaCard({ worldId, accent, form, setForm, saving, onSave, onDiscard }) {
  const draftTitle = cleanIdeaTitle(form.title)

  return (
    <ExpandableCard
      showExpandBtn={false}
      onClose={onDiscard}
      expandedContent={({ close }) => (
        <IdeaEditor
          worldId={worldId}
          accent={accent}
          form={form}
          setForm={setForm}
          saving={saving}
          isNew
          onSave={() => onSave(close)}
          onCancel={close}
        />
      )}
    >
      <AutoOpen />
      <div className={styles.ideaItem}>
        <div className={styles.ideaContent}>
          <div className={`${styles.ideaTitle} ${draftTitle ? '' : styles.draftTitle}`}>
            {draftTitle || 'Нова ідея…'}
          </div>
        </div>
      </div>
    </ExpandableCard>
  )
}
