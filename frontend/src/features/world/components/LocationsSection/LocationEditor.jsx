import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { IconButton } from '@mui/material'
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import { Close as CloseIcon } from '../../../../shared/components/PixelIcon/icons'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import {
  parseMinecraftCoords,
  toNetherCoords,
  toOverworldCoords,
} from '../../../../shared/utils/minecraft'
import { locationCategories, locationDimensions, useLocations } from '../shared/locationData'
import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { AutoOpen } from '../shared/ExpandableCard'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import styles from './LocationsSection.module.css'

export const COORD_KEYS = ['x', 'y', 'z']
export const MAX_LOCATION_PHOTOS = 8
export const MAX_COORD = 30_000_000
export const MAX_NAME_LENGTH = 200
export const cleanLocationName = (value) => String(value ?? '').replace(/\s*\n+\s*/g, ' ').trim()

export function validateCoordValue(raw) {
  if (raw === '' || raw === null || raw === undefined) return { valid: true, num: 0 }
  const str = String(raw).trim()
  if (str === '' || str === '-' || str === '+') return { valid: false, error: 'Введіть число' }
  const num = Number(str)
  if (!Number.isFinite(num)) return { valid: false, error: 'Некоректне число' }
  if (Math.abs(num) > MAX_COORD) {
    return { valid: false, error: 'Координата поза межами світу (±30 000 000)' }
  }
  return { valid: true, num: Math.round(num) }
}

const isMacPlatform = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '')

const descTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'var(--card-ink)',
}

export default function LocationEditor({
  worldId,
  accent,
  form,
  setForm,
  saving,
  isNew = true,
  editingId = null,
  existingPhotos = [],
  pendingPhotos = [],
  onAddPhotos,
  onRemovePendingPhoto,
  onDeleteExistingPhoto,
  onSave,
  onCancel,
  confirmDiscard = false,
  onDismissDiscard,
  onConfirmDiscard,
}) {
  const { notify } = useFeedback()
  const { data: locations = [] } = useLocations(worldId)
  const fileRef = useRef(null)
  const nameRef = useRef(null)
  const coordRefs = useRef({})
  const descWrapRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const catLabelId = useId()
  const dimLabelId = useId()

  useEffect(() => {
    nameRef.current?.focus({ preventScroll: true })
  }, [])

  const trimmedName = cleanLocationName(form.name)
  const duplicateName = useMemo(() => {
    if (!trimmedName) return false
    const lower = trimmedName.toLowerCase()
    return locations.some(
      (l) => l.id !== editingId && cleanLocationName(l.name).toLowerCase() === lower,
    )
  }, [locations, trimmedName, editingId])

  const coordChecks = useMemo(
    () => ({
      x: validateCoordValue(form.x),
      y: validateCoordValue(form.y),
      z: validateCoordValue(form.z),
    }),
    [form.x, form.y, form.z],
  )
  const firstCoordError =
    (!coordChecks.x.valid && `X: ${coordChecks.x.error}`) ||
    (!coordChecks.y.valid && `Y: ${coordChecks.y.error}`) ||
    (!coordChecks.z.valid && `Z: ${coordChecks.z.error}`) ||
    null

  const dim = form.dimension || 'overworld'
  const yWarning = useMemo(() => {
    if (!coordChecks.y.valid) return null
    const y = coordChecks.y.num
    if (dim === 'overworld' && (y < -64 || y > 320)) {
      return 'У Звичайному світі висота зазвичай від -64 до 320'
    }
    if ((dim === 'nether' || dim === 'end') && (y < 0 || y > 256)) {
      return 'У цьому вимірі висота зазвичай від 0 до 256'
    }
    return null
  }, [coordChecks.y, dim])

  const portalPreview = useMemo(() => {
    if (firstCoordError || dim === 'end') return null
    const { num: x } = coordChecks.x
    const { num: y } = coordChecks.y
    const { num: z } = coordChecks.z
    if (dim === 'overworld') {
      const p = toNetherCoords(x, y, z)
      return { label: 'Портал у Незері (÷8):', coords: `${p.x} / ${p.y} / ${p.z}` }
    }
    const p = toOverworldCoords(x, y, z)
    return { label: 'Портал у Звичайному світі (×8):', coords: `${p.x} / ${p.y} / ${p.z}` }
  }, [firstCoordError, dim, coordChecks])

  const totalPhotos = existingPhotos.length + pendingPhotos.length
  const remainingSlots = Math.max(0, MAX_LOCATION_PHOTOS - totalPhotos)

  const canSave = trimmedName.length > 0 && !firstCoordError && !saving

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

  const coordKey = (e, i) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (i < COORD_KEYS.length - 1) {
      coordRefs.current[COORD_KEYS[i + 1]]?.focus()
    } else {
      descWrapRef.current?.querySelector('[contenteditable="true"]')?.focus()
    }
  }

  const handleCoordPaste = (e) => {
    const text = e.clipboardData?.getData('text')
    const parsed = parseMinecraftCoords(text)
    if (!parsed) return
    e.preventDefault()
    setForm((f) => ({
      ...f,
      x: parsed.x,
      y: parsed.y,
      z: parsed.z,
      ...(parsed.dimension ? { dimension: parsed.dimension } : {}),
    }))
    notify('Координати розпізнано й заповнено')
  }

  const handleFormPaste = (e) => {
    const items = e.clipboardData?.items
    if (!items?.length) return
    const files = []
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (file) files.push(file)
      }
    }
    if (files.length > 0) {
      e.preventDefault()
      onAddPhotos?.(files)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer?.files?.length) {
      onAddPhotos?.(e.dataTransfer.files)
    }
  }

  const shortcutPrefix = isMacPlatform() ? '⌘' : 'Ctrl'

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <form
        onSubmit={submit}
        onKeyDown={onKeyDown}
        onPaste={handleFormPaste}
        className={styles.editorForm}
      >
        <div className={styles.detailsHead}>
          <div className={styles.nameInputWrap}>
            <input
              ref={nameRef}
              type="text"
              maxLength={MAX_NAME_LENGTH}
              className={styles.nameInput}
              aria-label="Назва локації"
              placeholder="Назва локації…"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
                  e.preventDefault()
                  coordRefs.current.x?.focus()
                }
              }}
            />
            {form.name.length >= 160 && (
              <span className={styles.nameCounter}>
                {form.name.length}/{MAX_NAME_LENGTH}
              </span>
            )}
          </div>
          {duplicateName && (
            <span className={styles.fieldWarn}>Локація з такою назвою вже є в цьому світі</span>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <span id={catLabelId} className={styles.fieldLabel}>
            Категорія
          </span>
          <div className={styles.catPickRow} role="group" aria-labelledby={catLabelId}>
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
        </div>

        <div className={styles.fieldGroup}>
          <span id={dimLabelId} className={styles.fieldLabel}>
            Вимір
          </span>
          <div className={styles.catPickRow} role="group" aria-labelledby={dimLabelId}>
            {locationDimensions.map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={dim === v}
                className={`${styles.catChip} ${dim === v ? styles.catChipActive : ''}`}
                onClick={() => setForm((f) => ({ ...f, dimension: v }))}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <div className={styles.fieldLabelRow}>
            <span className={styles.fieldLabel}>Координати</span>
            <span className={styles.fieldHint}>Можна вставити F3+C або «X Y Z»</span>
          </div>
          <div className={styles.editorCoords}>
            {COORD_KEYS.map((c, i) => {
              const invalid = !coordChecks[c].valid
              return (
                <label key={c} className={styles.coordBox}>
                  <span className={styles.coordLabel}>{c.toUpperCase()}</span>
                  <input
                    ref={(el) => {
                      coordRefs.current[c] = el
                    }}
                    type="number"
                    inputMode="numeric"
                    min={-MAX_COORD}
                    max={MAX_COORD}
                    step="1"
                    placeholder={c === 'y' ? '64' : '0'}
                    className={`${styles.coordInput} ${invalid ? styles.coordInputInvalid : ''}`}
                    value={form[c]}
                    onChange={(e) => setForm((f) => ({ ...f, [c]: e.target.value }))}
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => coordKey(e, i)}
                    onPaste={handleCoordPaste}
                    aria-label={`Координата ${c.toUpperCase()}`}
                    aria-invalid={invalid || undefined}
                  />
                </label>
              )
            })}
          </div>
          {firstCoordError && (
            <span className={styles.fieldError} role="alert">
              {firstCoordError}
            </span>
          )}
          {!firstCoordError && yWarning && <span className={styles.fieldWarn}>{yWarning}</span>}
          {portalPreview && (
            <div className={styles.portalPreview}>
              <span>{portalPreview.label}</span>
              <span className={styles.portalPreviewCoords}>{portalPreview.coords}</span>
            </div>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>Опис</span>
          <div ref={descWrapRef} className={styles.descBox}>
            <LocationRichTextEditor
              bare
              dark
              worldId={worldId}
              label="Опис локації"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              multiline
              minRows={3}
              placeholder="Опис, як дістатися, важливі деталі…"
              editableStyle={descTextStyle}
            />
          </div>
        </div>

        <div
          className={`${styles.photoZone} ${dragging ? styles.photoZoneDragging : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            if (remainingSlots > 0) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <div className={styles.photoZoneHead}>
            <span className={styles.fieldLabel}>
              Фото ({totalPhotos}/{MAX_LOCATION_PHOTOS})
            </span>
            <span className={styles.photoMeta}>До 5 МБ · перетягніть або Ctrl+V</span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            aria-label="Обрати фото"
            onChange={(e) => {
              if (e.target.files?.length) onAddPhotos?.(e.target.files)
              e.target.value = ''
            }}
          />
          <div className={styles.attachPreviews}>
            {existingPhotos.map((shot) => (
              <div key={`existing-${shot.id}`} className={styles.attachPreview}>
                <img src={shot.image} alt="" />
                {onDeleteExistingPhoto && (
                  <IconButton
                    size="small"
                    className={styles.attachRemove}
                    aria-label="Видалити фото"
                    onClick={() => onDeleteExistingPhoto(shot)}
                  >
                    <CloseIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                )}
              </div>
            ))}
            {pendingPhotos.map((photo, idx) => (
              <div key={photo.id} className={styles.attachPreview}>
                <img src={photo.url} alt="" />
                <IconButton
                  size="small"
                  className={styles.attachRemove}
                  aria-label="Прибрати фото"
                  onClick={() => onRemovePendingPhoto?.(idx)}
                >
                  <CloseIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </div>
            ))}
            {remainingSlots > 0 && (
              <button
                type="button"
                className={styles.photoBtn}
                onClick={() => fileRef.current?.click()}
              >
                <AddPhotoAlternateOutlinedIcon fontSize="small" />
                {totalPhotos > 0 ? 'Додати ще' : 'Додати фото'}
              </button>
            )}
          </div>
        </div>

        {confirmDiscard && (
          <div className={styles.discardBanner} role="alert">
            <span>Є незбережені зміни. Закрити без збереження?</span>
            <div className={styles.discardBannerActions}>
              <button type="button" className={styles.cancelBtn} onClick={onDismissDiscard}>
                Залишитись
              </button>
              <button type="button" className={styles.discardConfirmBtn} onClick={onConfirmDiscard}>
                Закрити
              </button>
            </div>
          </div>
        )}

        <div className={styles.editorFooter}>
          <span className={styles.editorHint}>
            {isNew
              ? `${shortcutPrefix} + Enter — створити`
              : `${shortcutPrefix} + Enter — зберегти`}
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
  pendingPhotos,
  onAddPhotos,
  onRemovePendingPhoto,
  onSave,
  onDiscard,
  isDirty,
  confirmDiscard,
  onRequestClose,
  onDismissDiscard,
}) {
  return (
    <div className={styles.createAnchor}>
      <ExpandableCard
        showExpandBtn={false}
        allowFullscreen={false}
        ariaLabel="Нова локація"
        beforeClose={() => {
          if (isDirty && !confirmDiscard) {
            onRequestClose?.()
            return false
          }
          return true
        }}
        onClose={onDiscard}
        expandedContent={({ close }) => (
          <LocationEditor
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={saving}
            pendingPhotos={pendingPhotos}
            onAddPhotos={onAddPhotos}
            onRemovePendingPhoto={onRemovePendingPhoto}
            onSave={() => onSave(close)}
            onCancel={() => {
              if (isDirty) onRequestClose?.()
              else close()
            }}
            confirmDiscard={confirmDiscard}
            onDismissDiscard={onDismissDiscard}
            onConfirmDiscard={close}
          />
        )}
      >
        <AutoOpen />
        <div aria-hidden="true" />
      </ExpandableCard>
    </div>
  )
}
