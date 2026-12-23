import { useEffect, useMemo, useRef, useState } from 'react'
import AddIcon from '@mui/icons-material/Add'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import { cleanWikiTitle, INFOBOX_SCHEMAS, PAGE_TYPE_LABELS, PAGE_TYPES } from './wikiSchemas'
import WikiTypeIcon from './WikiTypeIcon'
import wikiStyles from '../shared/wikiDialog.module.css'
import styles from './WikiSection.module.css'

const titleTextStyle = {
  fontFamily: 'var(--font-display)',
  fontSize: 'clamp(22px, 2.4vw, 32px)',
  fontWeight: 400,
  letterSpacing: '0.02em',
  lineHeight: 1.15,
  color: '#7B583D',
}

const contentTextStyle = {
  fontFamily: 'var(--font-accent)',
  fontSize: 'clamp(15px, 1.35vw, 20px)',
  lineHeight: 1.65,
  color: '#7B583D',
}

/**
 * Ліва сторінка редактора «Книга з пером»: обкладинка, назва, тип, інфобокс, теги та ігрова дата.
 */
export function WikiEditorLeft({
  worldId,
  form,
  setForm,
  isNew,
  duplicate,
  currentCoverUrl = null,
  onCtrlEnter,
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

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      onCtrlEnter?.()
    }
  }

  return (
    <div className={styles.editorCol} onKeyDown={onKeyDown}>
      <div className={styles.editorBadge}>
        <EditOutlinedIcon sx={{ fontSize: 18 }} />
        {isNew ? 'Новий запис у книзі' : 'Редагування запису'}
      </div>

      <div className={styles.titleRow}>
        <span className={styles.typeIconPreview} title={PAGE_TYPE_LABELS[form.page_type]}>
          <WikiTypeIcon type={form.page_type} fontSize={26} />
        </span>
        <div className={styles.titleGrow}>
          <LocationRichTextEditor
            popupClassName={wikiStyles.wikiDialog}
            bare
            worldId={worldId}
            label="Назва сторінки"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            autoFocus
            placeholder="Назва сторінки…"
            editableStyle={titleTextStyle}
          />
        </div>
      </div>

      {duplicate && (
        <p className={styles.dupWarningInline}>Сторінка з такою назвою вже існує — обери іншу.</p>
      )}

      <div className={styles.editorCoverRow}>
        <input
          ref={coverRef}
          type="file"
          accept="image/*"
          hidden
          aria-label="Обрати обкладинку сторінки"
          onChange={handleCoverPick}
        />
        {shownCover && (
          <div className={styles.pageCoverFrame}>
            <img src={shownCover} alt="" className={styles.pageCoverImg} />
            <button
              type="button"
              className={styles.coverRemoveBtn}
              onClick={() => setForm((f) => ({ ...f, cover_image: null, cover_image_clear: true }))}
            >
              Прибрати
            </button>
          </div>
        )}
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={() => coverRef.current?.click()}
        >
          {!shownCover && <AddIcon sx={{ fontSize: 18 }} />}
          {shownCover ? 'Змінити ілюстрацію' : 'Додати ілюстрацію'}
        </button>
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
            <Icon sx={{ fontSize: 13 }} />
            {label}
          </button>
        ))}
      </div>

      {(INFOBOX_SCHEMAS[form.page_type] || []).length > 0 && (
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
      )}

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
    </div>
  )
}

/**
 * Права сторінка редактора «Книга з пером»: текст статті, автодоповнення [[посилань]] та збереження.
 */
export function WikiEditorRight({
  worldId,
  form,
  setForm,
  saving,
  isNew,
  duplicate,
  existingPages = [],
  onSave,
  onCancel,
}) {
  const canSave = cleanWikiTitle(form.title).length > 0 && !saving && !duplicate

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (canSave) onSave()
    }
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
    <div className={styles.editorRightCol} onKeyDown={onKeyDown}>
      <div className={styles.editorBody}>
        <LocationRichTextEditor
          popupClassName={wikiStyles.wikiDialog}
          bare
          worldId={worldId}
          label="Зміст сторінки"
          value={form.content}
          onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
          multiline
          minRows={12}
          placeholder="Пиши текст сторінки… Підтримується Markdown (# Заголовок, **жирний**, - список) та посилання [[Назва]]"
          editableStyle={contentTextStyle}
        />

        {wikiSuggestMatch && (
          <div role="listbox" aria-label="Підказки сторінок Вікі" className={styles.wikiSuggestBox}>
            <span className={styles.wikiSuggestLabel}>Вставити посилання:</span>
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
          <button
            type="button"
            className={styles.saveBtn}
            disabled={!canSave}
            onClick={() => canSave && onSave()}
          >
            {saving ? 'Збереження…' : isNew ? 'Створити' : 'Зберегти'}
          </button>
        </span>
      </div>
    </div>
  )
}

export default WikiEditorLeft
