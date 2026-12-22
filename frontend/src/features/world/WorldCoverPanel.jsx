import { useId } from 'react'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined'
import { STOCK_WORLD_COVER_ITEMS } from '../../shared/stockImages'
import styles from './WorldEditDialog.module.css'

// Вкладка «Обкладинка» в налаштуваннях світу.
export default function WorldCoverPanel({
  coverAlt,
  resolvedCover,
  coverFile,
  selectedStockId,
  dragOver,
  setDragOver,
  onFileSelect,
  onStockPick,
  onRemove,
}) {
  const fileInputId = useId()

  return (
    <div className={styles.panelInner}>
      <div className={styles.coverHeroPreview}>
        {resolvedCover ? (
          <>
            <img src={resolvedCover.url} alt={coverAlt} className={styles.coverHeroImg} />
            <div className={styles.coverHeroOverlay}>
              <span className={styles.coverSourceBadge}>{resolvedCover.label}</span>
              <button type="button" className={styles.coverRemoveBtn} onClick={onRemove}>
                <DeleteOutlinedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                Видалити
              </button>
            </div>
          </>
        ) : (
          <div className={styles.coverEmpty}>
            <ImageOutlinedIcon sx={{ fontSize: 32, opacity: 0.6 }} aria-hidden="true" />
            <span className={styles.coverEmptyTitle}>Обкладинку не обрано</span>
            <span className={styles.coverEmptyHint}>
              Завантаж власний скріншот або обери готову ілюстрацію нижче
            </span>
          </div>
        )}
      </div>

      <label
        htmlFor={fileInputId}
        className={`${styles.dropzone} ${dragOver ? styles.dropzoneActive : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          const dropped = e.dataTransfer?.files?.[0]
          if (dropped) onFileSelect(dropped)
        }}
      >
        <input
          id={fileInputId}
          type="file"
          accept="image/*"
          className={styles.fileInputHidden}
          onChange={(e) => {
            const picked = e.target.files?.[0]
            e.target.value = ''
            if (picked) onFileSelect(picked)
          }}
        />
        <span className={styles.dropzoneIcon} aria-hidden="true">
          <UploadFileOutlinedIcon fontSize="small" />
        </span>
        <span className={styles.dropzoneText}>
          <span className={styles.dropzoneTitle}>
            {coverFile ? coverFile.name : 'Завантажити власне зображення'}
          </span>
          <span className={styles.dropzoneHint}>
            Перетягни файл сюди або натисни · JPG, PNG, WEBP або GIF (до 5 МБ)
          </span>
        </span>
      </label>

      <div className={styles.groupCard}>
        <div className={styles.stockHeader}>
          <p className={styles.groupTitle}>Готові стокові обкладинки</p>
        </div>
        <div className={styles.stockGrid} role="group" aria-label="Стокові обкладинки світу">
          {STOCK_WORLD_COVER_ITEMS.map((item) => {
            const selected = selectedStockId === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`${styles.stockThumb} ${selected ? styles.stockThumbSelected : ''}`}
                onClick={() => onStockPick(item.id)}
                aria-pressed={selected}
                aria-label={item.label}
              >
                <img
                  src={item.url}
                  alt=""
                  className={styles.stockThumbImg}
                  loading="lazy"
                  decoding="async"
                />
                <span className={styles.stockThumbLabel}>{item.label}</span>
                {selected && (
                  <span className={styles.stockThumbCheck} aria-hidden="true">
                    <CheckRoundedIcon sx={{ fontSize: 14 }} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
