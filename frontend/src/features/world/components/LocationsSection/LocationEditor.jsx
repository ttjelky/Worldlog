import { useRef } from 'react'
import { IconButton } from '@mui/material'
import { AddPhotoAlternateOutlined as AddPhotoAlternateOutlinedIcon, Close as CloseIcon, PhotoCameraOutlined as PhotoCameraOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import { locationCategories, locationDimensions } from '../shared/locationData'
import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { AutoOpen } from '../shared/ExpandableCard'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import styles from './LocationsSection.module.css'

export const COORD_KEYS = ['x', 'y', 'z']
export const cleanLocationName = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()

const nameTextStyle = {
  fontSize: 'clamp(24px, 4vw, 36px)',
  fontWeight: 500,
  letterSpacing: '-0.03em',
  lineHeight: 1.15,
  color: 'var(--card-ink)',
}

const descTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'var(--card-muted)',
}

export default function LocationEditor({
  worldId,
  accent,
  form,
  setForm,
  saving,
  isNew = true,
  pendingPhoto,
  onPickPhoto,
  onClearPhoto,
  onSave,
  onCancel,
}) {
  const fileRef = useRef(null)
  const coordRefs = useRef({})
  const canSave = cleanLocationName(form.name).length > 0 && !saving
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
  const clearZero = (c) => {
    if (form[c] === 0 || form[c] === '0') setForm((f) => ({ ...f, [c]: '' }))
  }
  const coordKey = (e, i) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (i < COORD_KEYS.length - 1) coordRefs.current[COORD_KEYS[i + 1]]?.focus()
    else if (canSave) onSave()
  }

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <form onSubmit={submit} onKeyDown={onKeyDown} className={styles.editorForm}>
        <div className={styles.detailsHead}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Назва локації"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            autoFocus
            placeholder="Назва"
            editableStyle={nameTextStyle}
          />
        </div>

        <div className={styles.catPickRow} role="group" aria-label="Категорія">
          {locationCategories.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={form.category === v}
              className={`${styles.catChip} ${form.category === v ? styles.catChipActive : ''}`}
              onClick={() => setForm((f) => ({ ...f, category: v }))}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.catPickRow} role="group" aria-label="Вимір">
          {locationDimensions.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={(form.dimension || 'overworld') === v}
              className={`${styles.catChip} ${(form.dimension || 'overworld') === v ? styles.catChipActive : ''}`}
              onClick={() => setForm((f) => ({ ...f, dimension: v }))}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.editorCoords}>
          {COORD_KEYS.map((c, i) => (
            <label key={c} className={styles.coordBox}>
              <span className={styles.coordLabel}>{c.toUpperCase()}</span>
              <input
                ref={(el) => {
                  coordRefs.current[c] = el
                }}
                type="number"
                step="1"
                className={styles.coordInput}
                value={form[c]}
                onChange={(e) => setForm((f) => ({ ...f, [c]: e.target.value }))}
                onFocus={() => clearZero(c)}
                onKeyDown={(e) => coordKey(e, i)}
                aria-label={`Координата ${c.toUpperCase()}`}
              />
            </label>
          ))}
        </div>

        <div className={styles.editorBody}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Опис локації"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            multiline
            minRows={3}
            placeholder="Опис…"
            editableStyle={descTextStyle}
          />
        </div>

        <div className={styles.photoRow}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Обрати фото"
            onChange={onPickPhoto}
          />
          {pendingPhoto ? (
            <div className={styles.attachPreviews}>
              <div className={styles.attachPreview}>
                <img src={pendingPhoto.url} alt="" />
                <IconButton
                  size="small"
                  className={styles.attachRemove}
                  aria-label="Прибрати фото"
                  onClick={onClearPhoto}
                >
                  <CloseIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className={styles.photoBtn}
              onClick={() => fileRef.current?.click()}
            >
              <AddPhotoAlternateOutlinedIcon fontSize="small" />
              Додати фото
            </button>
          )}
        </div>

        <div className={styles.editorFooter}>
          <span className={styles.editorHint}>
            {isNew ? 'Ctrl + Enter — створити' : 'Ctrl + Enter — зберегти'}
          </span>
          <span className={styles.editorActions}>
            <button type="button" className={styles.cancelBtn} onClick={onCancel}>
              Скасувати
            </button>
            <button type="submit" className={styles.saveBtn} disabled={!canSave}>
              {saving
                ? isNew
                  ? 'Створення…'
                  : 'Збереження…'
                : isNew
                  ? 'Створити'
                  : 'Зберегти'}
            </button>
          </span>
        </div>
      </form>
    </div>
  )
}

export function NewLocationCard({
  worldId,
  accent,
  form,
  setForm,
  saving,
  pendingPhoto,
  onPickPhoto,
  onClearPhoto,
  onSave,
  onDiscard,
}) {
  const draftName = cleanLocationName(form.name)

  return (
    <ExpandableCard
      showExpandBtn={false}
      onClose={onDiscard}
      expandedContent={({ close }) => (
        <LocationEditor
          worldId={worldId}
          accent={accent}
          form={form}
          setForm={setForm}
          saving={saving}
          pendingPhoto={pendingPhoto}
          onPickPhoto={onPickPhoto}
          onClearPhoto={onClearPhoto}
          onSave={() => onSave(close)}
          onCancel={close}
        />
      )}
    >
      <AutoOpen />
      <article className={styles.locTile}>
        <div className={styles.locThumbArea}>
          {pendingPhoto ? (
            <img className={styles.locThumb} src={pendingPhoto.url} alt="" />
          ) : (
            <div className={styles.locThumbPlaceholder}>
              <PhotoCameraOutlinedIcon />
            </div>
          )}
        </div>
        <div className={styles.locBody}>
          <div className={`${styles.locName} ${draftName ? '' : styles.draftName}`}>
            {draftName || 'Нова локація…'}
          </div>
        </div>
      </article>
    </ExpandableCard>
  )
}
