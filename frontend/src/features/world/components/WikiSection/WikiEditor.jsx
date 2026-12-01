import { useEffect, useMemo, useRef, useState } from 'react'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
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
  color: 'var(--card-ink)',
}

const contentTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'var(--card-muted)',
}

export default function WikiEditor({
  worldId,
  accent,
  form,
  setForm,
  saving,
  isNew,
  duplicate,
  currentCoverUrl = null,
  existingPages = [],
  onSave,
  onCancel,
}) {
  const { notify } = useFeedback()
  const coverRef = useRef(null)
  const [coverPreview, setCoverPreview] = useState(null)

  useEffect(() => {
    if (!(form.cover_image instanceof File)) {
      setCoverPreview(null)
      return undefined
    }
    const url = URL.createObjectURL(form.cover_image)
    setCoverPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [form.cover_image])

  const shownCover = coverPreview || (!form.cover_image_clear ? currentCoverUrl : null)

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
    const allowedKeys = new Set((INFOBOX_SCHEMAS[nextType] || []).map((f) => f.key))
    setForm((f) => ({
      ...f,
      page_type: nextType,
      infobox: Object.fromEntries(
        Object.entries(f.infobox || {}).filter(([k]) => allowedKeys.has(k)),
      ),
    }))
  }

  const handleCoverPick = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    setForm((f) => ({ ...f, cover_image: file, cover_image_clear: false }))
  }

  // Живе автодоповнення для [[Посилань]] на існуючі сторінки Вікі
  const wikiSuggestMatch = useMemo(() => {
    const content = form.content || ''
    const m = content.match(/\[\[([^[\]|]*)$/)
    if (!m) return null
    const q = m[1].trim().toLowerCase()
    const matches = existingPages
      .filter((p) => (p.title || '').toLowerCase().includes(q))
      .slice(0, 6)
    return matches.length > 0 ? { query: m[1], matches } : null
  }, [form.content, existingPages])

  const insertWikiLink = (title) => {
    setForm((f) => ({
      ...f,
      content: (f.content || '').replace(/\[\[([^[\]|]*)$/, `[[${title}]]`),
    }))
  }

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <form onSubmit={submit} onKeyDown={onKeyDown} className={styles.editorForm}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            ref={coverRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Обрати обкладинку сторінки"
            onChange={handleCoverPick}
          />
          {shownCover && (
            <div style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', maxHeight: 200 }}>
              <img
                src={shownCover}
                alt=""
                style={{ width: '100%', height: 180, objectFit: 'cover', display: 'block' }}
              />
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() =>
                  setForm((f) => ({ ...f, cover_image: null, cover_image_clear: true }))
                }
                style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.65)', color: '#fff' }}
              >
                Прибрати обкладинку
              </button>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => coverRef.current?.click()}
            >
              {shownCover ? 'Змінити обкладинку' : '+ Додати обкладинку'}
            </button>
          </div>
        </div>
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
            placeholder="Підтримується Markdown (# Заголовок, **жирний**, - список) та посилання [[Назва]]"
            editableStyle={contentTextStyle}
          />
          {wikiSuggestMatch && (
            <div
              role="listbox"
              aria-label="Підказки сторінок Вікі"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 6,
                marginTop: 8,
                padding: '8px 10px',
                borderRadius: 12,
                background: 'var(--card-tile)',
              }}
            >
              <span style={{ fontSize: 12, opacity: 0.7, alignSelf: 'center' }}>Вставити посилання:</span>
              {wikiSuggestMatch.matches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={styles.filterChip}
                  onClick={() => insertWikiLink(p.title)}
                >
                  [[{p.title}]]
                </button>
              ))}
            </div>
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
