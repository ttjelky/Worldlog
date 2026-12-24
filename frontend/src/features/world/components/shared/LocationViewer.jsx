import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import CloseIcon from '@mui/icons-material/Close'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import LocationOnIcon from '@mui/icons-material/PlaceOutlined'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import {
  formatCoordsText,
  formatTpCommand,
  toNetherCoords,
  toOverworldCoords,
} from '../../../../shared/utils/minecraft'
import { locationStock } from '../LocationsSection/locationMeta'
import { categoryLabel, dimensionLabel, useLocations } from './locationData'
import {
  hasMuiModalOpen,
  isTopModal,
  lockBody,
  popModal,
  pushModal,
  unlockBody,
} from '../../../../shared/utils/modalStack'
import sharedStyles from './section.module.css'
import styles from './LocationViewer.module.css'
import { openItem } from './openItem'
import { LocationViewerContext } from './locationViewerContext'

export default function LocationViewerProvider({ worldId, accent = '#A63C39', children }) {
  const { notify } = useFeedback()
  const [selected, setSelected] = useState(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const { data: locations = [] } = useLocations(worldId)
  const location = selected ? locations.find((l) => l.id === selected.id) || selected : null

  // Локація завжди відкривається своїм вікном. Цей перегляд лише для дошки, де
  // картку «Локації» приховано
  const openLocation = useCallback((loc) => {
    if (openItem('location', loc.id)) return true
    setSelected(loc)
    setActiveIdx(0)
    return false
  }, [])
  const close = useCallback(() => setSelected(null), [])

  const shots = location?.screenshots || []
  const safeIdx = shots.length > 0 ? Math.min(activeIdx, shots.length - 1) : 0
  const activeShot = shots[safeIdx] || null
  const stepShot = (dir) => {
    if (shots.length <= 1) return
    setActiveIdx((i) => (i + dir + shots.length) % shots.length)
  }

  const modalIdRef = useRef(null)
  if (!modalIdRef.current) modalIdRef.current = Symbol('location-viewer')

  // Esc закриває лише верхній перегляд, спільний лічильник не ламає overflow.
  useEffect(() => {
    if (!location) return undefined
    const modalId = modalIdRef.current
    pushModal(modalId)
    lockBody(modalId)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (e.defaultPrevented || !isTopModal(modalId) || hasMuiModalOpen()) return
        e.preventDefault()
        close()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      popModal(modalId)
      unlockBody(modalId)
    }
  }, [location, close])

  return (
    <LocationViewerContext.Provider value={{ openLocation }}>
      {children}
      {location &&
        createPortal(
          <div
            className={styles.backdrop}
            onClick={(e) => e.target === e.currentTarget && close()}
            role="dialog"
            aria-modal="true"
          >
            <div className={`${sharedStyles.card} ${styles.modal}`} style={{ '--accent': accent }}>
              <button
                type="button"
                className={styles.closeBtn}
                aria-label="Закрити локацію"
                onClick={close}
              >
                <CloseIcon />
              </button>

              <div className={styles.head}>
                <span className={styles.kicker}>
                  <LocationOnIcon fontSize="small" />
                  Локація
                </span>
                <h3 className={styles.name}>{location.name}</h3>
                <div className={styles.meta}>
                  <span className={styles.catPill}>{categoryLabel(location.category)}</span>
                  <span className={styles.catPill}>{dimensionLabel(location.dimension)}</span>
                  <button
                    type="button"
                    className={styles.coords}
                    style={{
                      border: 'none',
                      background: 'var(--card-tile)',
                      borderRadius: 999,
                      padding: '3px 10px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontFamily: 'inherit',
                    }}
                    title="Скопіювати координати"
                    onClick={() => {
                      const txt = formatCoordsText(location.x, location.y, location.z)
                      navigator.clipboard
                        ?.writeText(txt)
                        .then(() => notify(`Координати скопійовано: ${txt}`))
                        .catch(() => {})
                    }}
                  >
                    <span>
                      {location.x} {location.y} {location.z}
                    </span>
                    <ContentCopyIcon sx={{ fontSize: 12 }} />
                  </button>
                  <button
                    type="button"
                    className={styles.coords}
                    style={{
                      border: 'none',
                      background: 'var(--card-tile)',
                      borderRadius: 999,
                      padding: '3px 10px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontFamily: 'inherit',
                    }}
                    title="Скопіювати команду /tp"
                    onClick={() => {
                      const cmd = formatTpCommand(
                        location.x,
                        location.y,
                        location.z,
                        '@p',
                        location.dimension || 'overworld',
                      )
                      navigator.clipboard
                        ?.writeText(cmd)
                        .then(() => notify(`Скопійовано: ${cmd}`))
                        .catch(() => {})
                    }}
                  >
                    <span>/tp</span>
                    <ContentCopyIcon sx={{ fontSize: 12 }} />
                  </button>
                </div>
              </div>

              {activeShot ? (
                <div className={styles.galleryStage}>
                  <img className={styles.mainImg} src={activeShot.image} alt={location.name} />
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
              ) : (
                <img
                  className={styles.mainImg}
                  src={locationStock(location.category, location.id, location.dimension)}
                  alt={location.name}
                  loading="lazy"
                />
              )}

              {location.description && (
                <p className={styles.desc}>
                  <PlaceOutlinedIcon fontSize="small" />
                  <span>{location.description}</span>
                </p>
              )}

              {(location.dimension || 'overworld') !== 'end' &&
                (() => {
                  const isNether = location.dimension === 'nether'
                  const portal = isNether
                    ? toOverworldCoords(location.x, location.y, location.z)
                    : toNetherCoords(location.x, location.y, location.z)
                  return (
                    <div className={styles.footerNote}>
                      <span>{isNether ? 'Портал (Звичайний ×8):' : 'Портал (Незер ÷8):'}</span>
                      <span className={styles.coordsBig}>
                        {portal.x} / {portal.y} / {portal.z}
                      </span>
                    </div>
                  )
                })()}
            </div>
          </div>,
          document.body,
        )}
    </LocationViewerContext.Provider>
  )
}
