import { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import CloseIcon from '@mui/icons-material/Close'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import LocationOnIcon from '@mui/icons-material/LocationOn'
import { categoryLabel } from './locationData'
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

const LocationViewerContext = createContext({ openLocation: () => {} })

export function useLocationViewer() {
  return useContext(LocationViewerContext)
}

export default function LocationViewerProvider({ accent = '#A63C39', children }) {
  const [location, setLocation] = useState(null)
  const [activeIdx, setActiveIdx] = useState(0)

  const openLocation = useCallback((loc) => {
    setLocation(loc)
    setActiveIdx(0)
  }, [])
  const close = useCallback(() => setLocation(null), [])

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
    lockBody()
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
      unlockBody()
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
                  <span className={styles.coords}>
                    {location.x} {location.y} {location.z}
                  </span>
                </div>
              </div>

              {activeShot ? (
                <div className={styles.galleryStage}>
                  <img
                    className={styles.mainImg}
                    src={activeShot.image}
                    alt={location.name}
                  />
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
                <div className={styles.placeholder}>
                  <PhotoCameraOutlinedIcon />
                  <span>Ще немає фото</span>
                </div>
              )}

              {location.description && (
                <p className={styles.desc}>
                  <PlaceOutlinedIcon fontSize="small" />
                  <span>{location.description}</span>
                </p>
              )}

              <div className={styles.footerNote}>
                <span>Координати:</span>
                <span className={styles.coordsBig}>
                  {location.x} / {location.y} / {location.z}
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </LocationViewerContext.Provider>
  )
}
