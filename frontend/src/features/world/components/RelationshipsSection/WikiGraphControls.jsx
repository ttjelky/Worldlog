import { ZOOM_MAX, ZOOM_MIN } from './wikiGraphRender'
import styles from './WikiGraph.module.css'

export default function WikiGraphControls({
  zoom,
  readOnly,
  onFit,
  onZoomIn,
  onZoomOut,
  onResetLayout,
}) {
  return (
    <div className={styles.controls}>
      <div className={styles.controlsGroup}>
        <button
          type="button"
          className={styles.ctrlBtn}
          onClick={onFit}
          title="Вписати у вікно"
          aria-label="Вписати у вікно"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M4 4h5v2H6v3H4V4zm11 0h5v5h-2V6h-3V4zM4 15h2v3h3v2H4v-5zm12 0h2v3h-3v2h5v-5z"
            />
          </svg>
        </button>
      </div>
      <div className={styles.controlsGroup}>
        <button
          type="button"
          className={styles.ctrlBtn}
          onClick={onZoomOut}
          disabled={zoom <= ZOOM_MIN}
          title="Зменшити"
          aria-label="Зменшити"
        >
          −
        </button>
        <button
          type="button"
          className={styles.ctrlBtn}
          onClick={onZoomIn}
          disabled={zoom >= ZOOM_MAX}
          title="Збільшити"
          aria-label="Збільшити"
        >
          +
        </button>
      </div>
      {!readOnly && (
        <div className={styles.controlsGroup}>
          <button
            type="button"
            className={styles.ctrlBtn}
            onClick={onResetLayout}
            title="Скинути розташування"
            aria-label="Скинути розташування"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"
              />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}
