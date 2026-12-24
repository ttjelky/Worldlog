import { useEffect, useRef, useState } from 'react'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import AddPhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import MapIcon from '@mui/icons-material/MapOutlined'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import {
  formatCoordsText,
  formatTpCommand,
  toNetherCoords,
  toOverworldCoords,
} from '../../../../shared/utils/minecraft'
import { categoryLabel, dimensionLabel } from '../shared/locationData'
import { InlineText, InlineTitle } from '../shared/InlineEdit'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import { ItemFooter } from '../shared/ItemActions'
import RelationshipList from '../shared/RelationshipList'
import styles from './LocationsSection.module.css'
import { MAX_LOCATION_PHOTOS, MAX_NAME_LENGTH, locationCover } from './locationMeta'

// Назва локації не має ставати посиланням на саму себе
const noLocations = []

export default function LocationDetails({
  worldId,
  location,
  locations,
  accent,
  fields,
  onPatch,
  onShowOnMap,
  onDelete,
  onUpload,
  onDeleteShot,
  canEdit,
}) {
  const [linking, setLinking] = useState(false)
  const { notify } = useFeedback()
  const [isUploading, setIsUploading] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const [confirmShotId, setConfirmShotId] = useState(null)
  const fileInputRef = useRef(null)
  const shots = location.screenshots || []
  const dim = location.dimension || 'overworld'
  const portalTarget =
    dim === 'overworld'
      ? {
          label: 'Портал у Незері',
          dim: 'nether',
          coords: toNetherCoords(location.x, location.y, location.z),
        }
      : dim === 'nether'
        ? {
            label: 'Портал у звичайному світі',
            dim: 'overworld',
            coords: toOverworldCoords(location.x, location.y, location.z),
          }
        : null

  const canAddPhoto = canEdit && shots.length < MAX_LOCATION_PHOTOS
  const pickPhoto = () => fileInputRef.current?.click()

  const copyPlainCoords = () => {
    const text = formatCoordsText(location.x, location.y, location.z)
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        notify(`Координати скопійовано: ${text}`)
      })
      .catch(() => {})
  }

  const copyTp = (x, y, z, label, tpDim = dim) => {
    const cmd = formatTpCommand(x, y, z, '@p', tpDim)
    navigator.clipboard
      ?.writeText(cmd)
      .then(() => {
        notify(`${label}: ${cmd}`)
      })
      .catch(() => {})
  }

  useEffect(() => {
    setActiveIdx(0)
  }, [location.id])

  useEffect(() => {
    if (shots.length === 0) {
      setActiveIdx(0)
    } else if (activeIdx >= shots.length) {
      setActiveIdx(shots.length - 1)
    }
  }, [shots.length, activeIdx])

  const safeIdx = shots.length > 0 ? Math.min(activeIdx, shots.length - 1) : 0
  const activeShot = shots[safeIdx] || null

  const stepShot = (dir) => {
    if (shots.length <= 1) return
    setActiveIdx((i) => (i + dir + shots.length) % shots.length)
  }

  const handleUpload = async (file) => {
    if (!file || isUploading) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    setIsUploading(true)
    try {
      await onUpload(file)
      setActiveIdx(0)
    } catch {
      // Помилку вже показано в onError мутації
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={ui.head}>
        <div>
          <p className={ui.kicker}>
            {categoryLabel(location.category)}
            {dim !== 'overworld' && `, ${dimensionLabel(dim)}`}
          </p>
          <h3 className={ui.title}>
            <InlineTitle
              label="Назва локації"
              value={location.name}
              locations={noLocations}
              maxLength={MAX_NAME_LENGTH}
              onSave={canEdit && ((name) => onPatch({ name }))}
            />
          </h3>
        </div>
      </div>

      {activeShot ? (
        <div className={styles.galleryWrap}>
          <div className={styles.galleryStage}>
            <img className={styles.cover} src={activeShot.image} alt={location.name} />
            {shots.length > 1 && (
              <>
                <button
                  type="button"
                  className={`${styles.galleryArrow} ${styles.galleryPrev}`}
                  aria-label="Попереднє фото"
                  onClick={() => stepShot(-1)}
                >
                  <ChevronLeftIcon fontSize="small" />
                </button>
                <button
                  type="button"
                  className={`${styles.galleryArrow} ${styles.galleryNext}`}
                  aria-label="Наступне фото"
                  onClick={() => stepShot(1)}
                >
                  <ChevronRightIcon fontSize="small" />
                </button>
                <span className={styles.galleryCounter}>
                  {safeIdx + 1} / {shots.length}
                </span>
              </>
            )}
          </div>
          {shots.length > 1 && (
            <div className={styles.galleryThumbs} role="tablist" aria-label="Скріншоти локації">
              {shots.map((shot, idx) => (
                <button
                  key={shot.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIdx}
                  aria-label={`Фото ${idx + 1}`}
                  className={`${styles.galleryThumbBtn} ${idx === safeIdx ? styles.galleryThumbActive : ''}`}
                  onClick={() => setActiveIdx(idx)}
                >
                  <img src={shot.image} alt="" className={styles.galleryThumbImg} />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <img className={styles.cover} src={locationCover(location)} alt="" decoding="async" />
      )}

      {confirmShotId !== null && activeShot?.id === confirmShotId && (
        <div className={ui.chips} role="alert">
          <span>Видалити це фото? Повернути його не вийде.</span>
          <button
            type="button"
            className={ui.quiet}
            onClick={() => {
              setConfirmShotId(null)
              onDeleteShot(activeShot)
            }}
          >
            Видалити
          </button>
          <button type="button" className={ui.quiet} onClick={() => setConfirmShotId(null)}>
            Залишити
          </button>
        </div>
      )}

      <div className={ui.chips}>
        <button
          type="button"
          className={ui.chip}
          title="Скопіювати координати"
          onClick={copyPlainCoords}
        >
          {location.x} {location.y} {location.z}
          <ContentCopyIcon sx={{ fontSize: 14 }} />
        </button>
      </div>

      <InlineText
        label="Опис локації"
        value={location.description}
        worldId={worldId}
        locations={locations}
        placeholder="Що тут є…"
        minHeight={48}
        onSave={canEdit && ((description) => onPatch({ description }))}
      />

      <RelationshipList
        worldId={worldId}
        sourceType="location"
        sourceId={location.id}
        accent={accent}
        canEdit={canEdit}
        adding={linking}
        onAddingChange={setLinking}
      />

      <ItemFooter
        fields={canEdit && fields}
        onLink={canEdit ? () => setLinking(true) : undefined}
        menu={[
          {
            label: 'Скопіювати /tp сюди',
            icon: <ContentCopyIcon fontSize="small" />,
            onClick: () => copyTp(location.x, location.y, location.z, 'Скопійовано'),
          },
          ...(portalTarget
            ? [
                {
                  label: `${portalTarget.label}: ${portalTarget.coords.x} ${portalTarget.coords.y} ${portalTarget.coords.z}`,
                  icon: <ContentCopyIcon fontSize="small" />,
                  onClick: () =>
                    copyTp(
                      portalTarget.coords.x,
                      portalTarget.coords.y,
                      portalTarget.coords.z,
                      `${portalTarget.label} /tp`,
                      portalTarget.dim,
                    ),
                },
              ]
            : []),
          ...(canAddPhoto && shots.length > 0
            ? [
                {
                  label: 'Додати фото',
                  icon: <AddPhotoIcon fontSize="small" />,
                  onClick: pickPhoto,
                  disabled: isUploading,
                },
              ]
            : []),
          ...(canEdit && activeShot
            ? [
                {
                  label: 'Видалити це фото',
                  icon: <DeleteOutlinedIcon fontSize="small" />,
                  onClick: () => setConfirmShotId(activeShot.id),
                },
              ]
            : []),
          ...(canEdit
            ? [
                {
                  label: 'Видалити локацію',
                  icon: <DeleteOutlinedIcon fontSize="small" />,
                  onClick: onDelete,
                  danger: true,
                },
              ]
            : []),
        ]}
      >
        <button
          type="button"
          className={`${ui.quiet} ${ui.compact}`}
          title="Показати на мапі"
          onClick={onShowOnMap}
        >
          <MapIcon fontSize="small" />
          <span>На мапі</span>
        </button>
        {canAddPhoto && (shots.length === 0 || isUploading) && (
          <button
            type="button"
            className={`${ui.quiet} ${ui.iconBtn}`}
            aria-label="Додати фото"
            title={isUploading ? 'Завантаження…' : 'Додати фото'}
            disabled={isUploading}
            onClick={pickPhoto}
          >
            <AddPhotoIcon fontSize="small" />
          </button>
        )}
      </ItemFooter>
      {canEdit && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          aria-label="Нове фото локації"
          onChange={(e) => handleUpload(e.target.files?.[0])}
        />
      )}
    </div>
  )
}
