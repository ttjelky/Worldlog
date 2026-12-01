import { useEffect, useRef, useState } from 'react'
import { Button, IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { AddPhotoAlternateOutlined as AddPhotoAlternateOutlinedIcon, ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon, ContentCopy as ContentCopyIcon } from '../../../../shared/components/PixelIcon/icons'
import { STOCK_LOCATION_IMAGES } from '../../../../shared/stockImages'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import { formatCoordsText, formatTpCommand, toNetherCoords, toOverworldCoords } from '../../../../shared/utils/minecraft'
import { categoryLabel, dimensionLabel, useLocations } from '../shared/locationData'
import LocationBadgeText from '../shared/LocationBadgeText'
import sharedStyles from '../shared/section.module.css'
import RelationshipList from '../shared/RelationshipList'
import styles from './LocationsSection.module.css'

const locationStockKey = (cat) => {
  if (cat === 'village') return 'town'
  if (cat === 'temple') return 'build'
  return cat || 'other'
}

export const locationStock = (cat) =>
  STOCK_LOCATION_IMAGES[locationStockKey(cat)] || STOCK_LOCATION_IMAGES.other

export default function LocationDetails({
  worldId,
  location,
  accent,
  uploading,
  onEdit,
  onDelete,
  onUpload,
  onDeleteShot,
  canEdit,
}) {
  const { notify } = useFeedback()
  const { data: locations = [] } = useLocations(worldId)
  const [isUploading, setIsUploading] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const [confirmShotId, setConfirmShotId] = useState(null)
  const fileInputRef = useRef(null)
  const shots = location.screenshots || []
  const maxShots = 8
  const dim = location.dimension || 'overworld'
  const portalTarget =
    dim === 'overworld'
      ? {
          label: 'Незер',
          dim: 'nether',
          coords: toNetherCoords(location.x, location.y, location.z),
          hint: 'Координати порталу в Незері (÷8). Натисни, щоб скопіювати /tp',
        }
      : dim === 'nether'
        ? {
            label: 'Звичайний',
            dim: 'overworld',
            coords: toOverworldCoords(location.x, location.y, location.z),
            hint: 'Координати порталу у Звичайному світі (×8). Натисни, щоб скопіювати /tp',
          }
        : null

  const copyPlainCoords = () => {
    const text = formatCoordsText(location.x, location.y, location.z)
    navigator.clipboard?.writeText(text).then(() => {
      notify(`Координати скопійовано: ${text}`)
    }).catch(() => {})
  }

  const copyTp = (x, y, z, label, tpDim = dim) => {
    const cmd = formatTpCommand(x, y, z, '@p', tpDim)
    navigator.clipboard?.writeText(cmd).then(() => {
      notify(`${label}: ${cmd}`)
    }).catch(() => {})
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
  const category = categoryLabel(location.category)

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

  const chipStyle = {
    border: 'none',
    background: 'var(--card-tile)',
    borderRadius: 999,
    padding: '4px 10px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    cursor: 'pointer',
    fontFamily: 'inherit',
  }

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <div className={styles.detailsHead}>
        <h3 className={styles.detailsName}>{location.name}</h3>
        <div className={styles.detailsMeta}>
          <span className={`${styles.catPill} ${styles.detailsPill}`}>{category}</span>
          <span className={`${styles.catPill} ${styles.detailsPill}`}>{dimensionLabel(dim)}</span>
          <button
            type="button"
            className={styles.detailsCoords}
            style={chipStyle}
            title="Скопіювати координати X Y Z"
            onClick={copyPlainCoords}
          >
            <span>
              {location.x} {location.y} {location.z}
            </span>
            <ContentCopyIcon sx={{ fontSize: 13 }} />
          </button>
          <button
            type="button"
            className={styles.detailsCoords}
            style={chipStyle}
            title="Скопіювати команду /tp"
            onClick={() => copyTp(location.x, location.y, location.z, 'Скопійовано')}
          >
            <span>/tp</span>
            <ContentCopyIcon sx={{ fontSize: 13 }} />
          </button>
          {portalTarget && (
            <button
              type="button"
              className={styles.detailsCoords}
              style={chipStyle}
              title={portalTarget.hint}
              onClick={() =>
                copyTp(
                  portalTarget.coords.x,
                  portalTarget.coords.y,
                  portalTarget.coords.z,
                  `${portalTarget.label} /tp`,
                  portalTarget.dim,
                )
              }
            >
              <span>
                {portalTarget.label}: {portalTarget.coords.x} {portalTarget.coords.y} {portalTarget.coords.z}
              </span>
              <ContentCopyIcon sx={{ fontSize: 13 }} />
            </button>
          )}
        </div>
      </div>

      {activeShot ? (
        <div className={styles.galleryWrap}>
          <div className={styles.galleryStage}>
            <img className={styles.detailsMainImg} src={activeShot.image} alt={location.name} />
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
        <img
          className={styles.detailsMainImg}
          src={locationStock(location.category)}
          alt={location.name}
          loading="lazy"
          decoding="async"
        />
      )}

      {location.description && (
        <p className={styles.detailsDesc}>
          <LocationBadgeText text={location.description} locations={locations} />
        </p>
      )}

      <RelationshipList
        worldId={worldId}
        sourceType="location"
        sourceId={location.id}
        canEdit={canEdit}
      />

      <div className={styles.detailsFooter}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => handleUpload(e.target.files?.[0])}
        />
        {canEdit && (
          <>
            {shots.length < maxShots && (
              <Button
                variant="contained"
                size="small"
                disabled={isUploading || uploading}
                startIcon={<AddPhotoAlternateOutlinedIcon />}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading || uploading
                  ? 'Завантаження…'
                  : shots.length > 0
                    ? `Додати фото (${shots.length}/${maxShots})`
                    : 'Додати фото'}
              </Button>
            )}
            {activeShot && (
              confirmShotId === activeShot.id ? (
                <Button
                  size="small"
                  color="error"
                  variant="outlined"
                  disabled={isUploading || uploading}
                  onClick={() => {
                    setConfirmShotId(null)
                    onDeleteShot(activeShot)
                  }}
                >
                  Підтвердити видалення
                </Button>
              ) : (
                <IconButton
                  className={styles.actionBtn}
                  aria-label="Видалити фото"
                  disabled={isUploading || uploading}
                  onClick={() => setConfirmShotId(activeShot.id)}
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              )
            )}
          </>
        )}
        <div className={styles.locSpacer} />
        {canEdit && (
          <>
            <IconButton className={styles.actionBtn} aria-label="Редагувати локацію" onClick={onEdit}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton className={styles.actionBtn} aria-label="Видалити локацію" onClick={onDelete}>
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </>
        )}
      </div>
    </div>
  )
}
