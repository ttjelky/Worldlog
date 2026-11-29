import { useEffect, useRef, useState } from 'react'
import { Button, IconButton } from '@mui/material'
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { STOCK_LOCATION_IMAGES } from '../../../../shared/stockImages'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import { formatTpCommand, toNetherCoords } from '../../../../shared/utils/minecraft'
import { categoryLabel } from '../shared/locationData'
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
  const [isUploading, setIsUploading] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const fileInputRef = useRef(null)
  const shots = location.screenshots || []
  const maxShots = 8
  const nether = toNetherCoords(location.x, location.y, location.z)

  const copyTp = (x, y, z, label) => {
    const cmd = formatTpCommand(x, y, z)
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
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <div className={styles.detailsHead}>
        <h3 className={styles.detailsName}>{location.name}</h3>
        <div className={styles.detailsMeta}>
          <span className={`${styles.catPill} ${styles.detailsPill}`}>{category}</span>
          <button
            type="button"
            className={styles.detailsCoords}
            style={{
              border: 'none',
              background: 'rgba(255, 255, 255, 0.14)',
              borderRadius: 999,
              padding: '4px 10px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
            title="Скопіювати команду /tp для Звичайного світу"
            onClick={() => copyTp(location.x, location.y, location.z, 'Скопійовано')}
          >
            <span>
              {location.x} {location.y} {location.z}
            </span>
            <ContentCopyIcon sx={{ fontSize: 13 }} />
          </button>
          <button
            type="button"
            className={styles.detailsCoords}
            style={{
              border: 'none',
              background: 'rgba(255, 255, 255, 0.1)',
              borderRadius: 999,
              padding: '4px 10px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
            title="Координати порталу в Незері (÷8). Натисни, щоб скопіювати /tp"
            onClick={() => copyTp(nether.x, nether.y, nether.z, 'Незер /tp')}
          >
            <span>
              Незер: {nether.x} {nether.y} {nether.z}
            </span>
            <ContentCopyIcon sx={{ fontSize: 13 }} />
          </button>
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

      {location.description && <p className={styles.detailsDesc}>{location.description}</p>}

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
              <IconButton
                className={styles.actionBtn}
                aria-label="Видалити фото"
                disabled={isUploading || uploading}
                onClick={() => onDeleteShot(activeShot)}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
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
