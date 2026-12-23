import AddIcon from '@mui/icons-material/Add'
import FitScreenIcon from '@mui/icons-material/FitScreenOutlined'
import RemoveIcon from '@mui/icons-material/Remove'
import RestartAltIcon from '@mui/icons-material/RestartAltOutlined'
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
          <FitScreenIcon fontSize="small" />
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
          <RemoveIcon fontSize="small" />
        </button>
        <button
          type="button"
          className={styles.ctrlBtn}
          onClick={onZoomIn}
          disabled={zoom >= ZOOM_MAX}
          title="Збільшити"
          aria-label="Збільшити"
        >
          <AddIcon fontSize="small" />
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
            <RestartAltIcon fontSize="small" />
          </button>
        </div>
      )}
    </div>
  )
}
