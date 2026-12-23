import { useEffect, useRef, useState } from 'react'
import { Fade } from '@mui/material'
import AddPhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import LayersIcon from '@mui/icons-material/LayersOutlined'
import OpenWithIcon from '@mui/icons-material/OpenWithOutlined'
import { layerOptions } from './mapMeta'
import styles from './WorldMap.module.css'

/** Кнопка «Шари»: що показувати на мапі, і картинка під нею. */
export default function MapLayers({
  layers,
  onChange,
  canEdit,
  hasImage,
  hasPortal,
  disabled,
  onPickImage,
  onAdjustImage,
  onDeleteImage,
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const fileRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => !rootRef.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    // На window: раніше за мапу й вікно, які слухають document
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  const run = (action) => () => {
    setOpen(false)
    action()
  }

  return (
    <div className={styles.layers} ref={rootRef}>
      <button
        type="button"
        className={styles.layersBtn}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        <LayersIcon fontSize="small" />
        Шари
      </button>
      <Fade in={open} timeout={{ enter: 180, exit: 130 }} unmountOnExit>
        <div className={styles.layersMenu}>
          {layerOptions
            .filter(([id]) => (id !== 'portal' || hasPortal) && (id !== 'image' || hasImage))
            .map(([id, label, hint]) => (
              <label key={id} className={styles.layerRow}>
                <span>
                  {label}
                  {hint && <small>{hint}</small>}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className={styles.switch}
                  checked={layers[id]}
                  onChange={(e) => onChange({ [id]: e.target.checked })}
                />
              </label>
            ))}
          {hasImage && layers.image && (
            <label className={styles.layerRow}>
              <span>Прозорість картинки</span>
              <input
                type="range"
                min="0.15"
                max="1"
                step="0.05"
                value={layers.opacity}
                onChange={(e) => onChange({ opacity: Number(e.target.value) })}
              />
            </label>
          )}
          {canEdit && (
            <div className={styles.layerActions}>
              <button
                type="button"
                className={styles.menuBtn}
                onClick={() => fileRef.current?.click()}
              >
                <AddPhotoIcon fontSize="small" />
                {hasImage ? 'Замінити картинку' : 'Покласти картинку під мапу'}
              </button>
              {hasImage && (
                <>
                  <button type="button" className={styles.menuBtn} onClick={run(onAdjustImage)}>
                    <OpenWithIcon fontSize="small" />
                    Посунути картинку
                  </button>
                  <button type="button" className={styles.menuBtn} onClick={run(onDeleteImage)}>
                    <DeleteIcon fontSize="small" />
                    Видалити картинку
                  </button>
                </>
              )}
              {!hasImage && (
                <p className={styles.hint}>Підійде знімок із Dynmap, Chunkbase або мапи в грі.</p>
              )}
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Картинка для мапи"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) run(() => onPickImage(file))()
            }}
          />
        </div>
      </Fade>
    </div>
  )
}
