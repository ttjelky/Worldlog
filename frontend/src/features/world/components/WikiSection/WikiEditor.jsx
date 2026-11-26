import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { AutoOpen } from '../shared/ExpandableCard'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import {
  cleanWikiTitle,
  INFOBOX_SCHEMAS,
  PAGE_TYPE_LABELS,
  PAGE_TYPES,
  WikiTypeIcon,
} from './wikiSchemas'
import styles from './WikiSection.module.css'

const titleTextStyle = {
  fontSize: 'clamp(24px, 4vw, 36px)',
  fontWeight: 500,
  letterSpacing: '-0.03em',
  lineHeight: 1.15,
  color: '#ffffff',
}

const contentTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'rgba(255, 255, 255, 0.88)',
}

export default function WikiEditor({
  worldId,
  accent,
  form,
  setForm,
  saving,
  isNew,
  duplicate,
  onSave,
  onCancel,
}) {
  const canSave = cleanWikiTitle(form.title).length > 0 && !saving && !duplicate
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
  const pickType = (nextType) => {
    setForm((f) => ({ ...f, page_type: nextType }))
  }

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <form onSubmit={submit} onKeyDown={onKeyDown} className={styles.editorForm}>
        <div className={styles.detailsHead}>
          <div className={styles.titleRow}>
            <span className={styles.typeIconPreview} title={PAGE_TYPE_LABELS[form.page_type]}>
              <WikiTypeIcon type={form.page_type} fontSize={30} />
            </span>
            <div className={styles.titleGrow}>
              <LocationRichTextEditor
                bare
                dark
                worldId={worldId}
                label="Назва сторінки"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                autoFocus
                placeholder="Назва"
                editableStyle={titleTextStyle}
              />
            </div>
          </div>
          {duplicate && (
            <p className={styles.dupWarningInline}>
              Сторінка з такою назвою вже існує — обери іншу.
            </p>
          )}
        </div>

        <div className={styles.typePickRow} role="group" aria-label="Тип сторінки">
          {PAGE_TYPES.map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={form.page_type === value}
              className={`${styles.filterChip} ${
                form.page_type === value ? styles.filterChipActive : ''
              }`}
              onClick={() => pickType(value)}
              title={label}
            >
              <Icon sx={{ fontSize: 14 }} />
              {label}
            </button>
          ))}
        </div>

        <div className={styles.infoGrid}>
          {(INFOBOX_SCHEMAS[form.page_type] || []).map((field) => (
            <label key={field.key} className={styles.infoField}>
              <span className={styles.infoLabel}>{field.label}</span>
              {field.options ? (
                <select
                  className={styles.infoInput}
                  value={form.infobox[field.key] || ''}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      infobox: { ...f.infobox, [field.key]: e.target.value },
                    }))
                  }
                  aria-label={field.label}
                >
                  <option value="">— обери —</option>
                  {Object.entries(field.options).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  className={styles.infoInput}
                  value={form.infobox[field.key] || ''}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      infobox: { ...f.infobox, [field.key]: e.target.value },
                    }))
                  }
                  aria-label={field.label}
                />
              )}
            </label>
          ))}
        </div>

        <div className={styles.editorMetaRow}>
          <input
            type="text"
            className={styles.infoInput}
            aria-label="Теги"
            placeholder="Теги (через кому)"
            value={form.tags}
            onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
          />
          <input
            type="text"
            className={styles.infoInput}
            aria-label="Дата в ігровому світі"
            placeholder="Дата в світі (Рік 3, Весна)"
            value={form.world_date}
            onChange={(e) => setForm((f) => ({ ...f, world_date: e.target.value }))}
          />
        </div>

        <div className={styles.editorBody}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Зміст сторінки"
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            multiline
            minRows={8}
            placeholder="Зміст… Посилання на інші сторінки: [[Назва]]"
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

export function NewPageCard({ worldId, accent, form, setForm, saving, duplicate, onSave, onDiscard }) {
  const draftTitle = cleanWikiTitle(form.title)

  return (
    <ExpandableCard
      showExpandBtn={false}
      onClose={onDiscard}
      expandedContent={({ close }) => (
        <WikiEditor
          worldId={worldId}
          accent={accent}
          form={form}
          setForm={setForm}
          saving={saving}
          isNew
          duplicate={duplicate}
          onSave={() => onSave(close)}
          onCancel={close}
        />
      )}
    >
      <AutoOpen />
      <div className={`${styles.pageCard} ${styles.pageCardDraft}`}>
        <div className={styles.pageCardThumb}>
          <span className={styles.pageCardEmoji}>
            <WikiTypeIcon type={form.page_type} fontSize={34} />
          </span>
          <span className={styles.pageCardType}>
            {PAGE_TYPE_LABELS[form.page_type] || form.page_type}
          </span>
        </div>
        <div className={`${styles.pageCardTitle} ${draftTitle ? '' : styles.draftTitle}`}>
          {draftTitle || 'Нова сторінка…'}
        </div>
      </div>
    </ExpandableCard>
  )
}
