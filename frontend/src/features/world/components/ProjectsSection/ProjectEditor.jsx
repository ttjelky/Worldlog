import { Close as CloseIcon } from '../../../../shared/components/PixelIcon/icons'
import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { AutoOpen } from '../shared/ExpandableCard'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import { cleanProjectTitle } from './projectMeta'
import styles from './ProjectsSection.module.css'

const titleTextStyle = {
  fontSize: 'clamp(24px, 4vw, 36px)',
  fontWeight: 500,
  letterSpacing: '-0.03em',
  lineHeight: 1.15,
  color: 'var(--card-ink)',
}

const descTextStyle = {
  fontSize: '15px',
  lineHeight: 1.45,
  color: 'var(--card-muted)',
}

export default function ProjectEditor({
  worldId,
  accent,
  form,
  setForm,
  saving,
  isNew,
  onSave,
  onCancel,
}) {
  const canSave = cleanProjectTitle(form.title).length > 0 && !saving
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
            label="Назва проєкту"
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
            label="Опис проєкту"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            multiline
            minRows={3}
            placeholder="Опис…"
            editableStyle={descTextStyle}
          />
        </div>
        <div className={styles.dueRow}>
          <span className={styles.dueLabel}>Дедлайн</span>
          <input
            type="date"
            className={styles.dueInput}
            aria-label="Дедлайн проєкту"
            value={form.due_date}
            onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
          />
          {form.due_date && (
            <button
              type="button"
              className={styles.dueClear}
              aria-label="Прибрати дедлайн"
              title="Прибрати дедлайн"
              onClick={() => setForm((f) => ({ ...f, due_date: '' }))}
            >
              <CloseIcon sx={{ fontSize: 16 }} />
            </button>
          )}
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

export function NewProjectCard({ worldId, accent, form, setForm, saving, onSave, onDiscard }) {
  const draftTitle = cleanProjectTitle(form.title)

  return (
    <ExpandableCard
      showExpandBtn={false}
      onClose={onDiscard}
      expandedContent={({ close }) => (
        <ProjectEditor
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
      <div className={styles.projectItem}>
        <div className={`${styles.projectTitle} ${draftTitle ? '' : styles.draftTitle}`}>
          {draftTitle || 'Новий проєкт…'}
        </div>
      </div>
    </ExpandableCard>
  )
}
