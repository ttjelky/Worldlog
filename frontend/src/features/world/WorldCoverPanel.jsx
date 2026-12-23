import { useId } from 'react'
import { STOCK_WORLD_COVER_ITEMS } from '../../shared/stockImages'
import styles from './WorldEditDialog.module.css'

// Вкладка «Обкладинка» в налаштуваннях світу.
export default function WorldCoverPanel({
  coverAlt,
  resolvedCover,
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
      <div
        className={`${styles.coverHeroPreview} ${dragOver ? styles.coverHeroDrag : ''}`}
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
        {resolvedCover ? (
          <img src={resolvedCover.url} alt={coverAlt} className={styles.coverHeroImg} />
        ) : (
          <span className={styles.coverEmpty}>Обкладинки ще немає</span>
        )}
        <div className={styles.coverHeroOverlay}>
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
          <label htmlFor={fileInputId} className={styles.coverBtn}>
            Своє зображення
          </label>
          {resolvedCover && (
            <button type="button" className={styles.coverBtn} onClick={onRemove}>
              Прибрати
            </button>
          )}
        </div>
      </div>

      <div className={styles.stockGrid} role="group" aria-label="Готові обкладинки">
        {STOCK_WORLD_COVER_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.stockThumb}
            onClick={() => onStockPick(item.id)}
            aria-pressed={selectedStockId === item.id}
            aria-label={item.label}
            title={item.label}
          >
            <img
              src={item.url}
              alt=""
              className={styles.stockThumbImg}
              loading="lazy"
              decoding="async"
            />
          </button>
        ))}
      </div>
    </div>
  )
}
