import { useRef, useState } from 'react'
import {
  AddPhotoAlternateOutlined as AddPhotoIcon,
  Close as CloseIcon,
} from '../../../../shared/components/PixelIcon/icons'
import ui from '../shared/window.module.css'
import { MAX_LOCATION_PHOTOS } from './locationMeta'
import styles from './LocationsSection.module.css'

export default function LocationPhotosField({ existing, pending, onAdd, onRemove, onDelete }) {
  const fileRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const total = existing.length + pending.length
  const hasRoom = total < MAX_LOCATION_PHOTOS

  return (
    <div
      className={`${styles.photoZone} ${dragging ? styles.photoZoneDragging : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        if (hasRoom) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (e.dataTransfer?.files?.length) onAdd(e.dataTransfer.files)
      }}
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Обрати фото"
        onChange={(e) => {
          if (e.target.files?.length) onAdd(e.target.files)
          e.target.value = ''
        }}
      />
      {[
        ...existing.map((shot) => ({
          key: `shot-${shot.id}`,
          src: shot.image,
          label: 'Видалити фото',
          onClick: () => onDelete(shot),
        })),
        ...pending.map((photo, i) => ({
          key: photo.id,
          src: photo.url,
          label: 'Прибрати фото',
          onClick: () => onRemove(i),
        })),
      ].map(({ key, src, label, onClick }) => (
        <div key={key} className={styles.preview}>
          <img src={src} alt="" />
          <button type="button" aria-label={label} title={label} onClick={onClick}>
            <CloseIcon sx={{ fontSize: 16 }} />
          </button>
        </div>
      ))}
      {hasRoom && (
        <button type="button" className={ui.quiet} onClick={() => fileRef.current?.click()}>
          <AddPhotoIcon fontSize="small" />
          {total > 0 ? 'Ще фото' : 'Вибрати фото'}
        </button>
      )}
      <p className={ui.hint}>
        Можна перетягнути сюди або вставити через Ctrl+V. До {MAX_LOCATION_PHOTOS} фото, кожне до 5
        МБ.
      </p>
    </div>
  )
}
