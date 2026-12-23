import { useRef } from 'react'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { useExpandableCard } from './expandableCardContext'
import styles from './window.module.css'

/**
 * Розділ у вікні: зліва список, справа вибраний елемент.
 * На телефоні видно щось одне: picked — користувач сам відкрив елемент.
 */
export default function SplitView({ list, detail, picked, onBack, emptyText }) {
  const { guard } = useExpandableCard()
  const listRef = useRef(null)
  useListMotion(listRef)
  return (
    <div
      className={`wl-split ${styles.split} ${
        picked ? `wl-split-detail ${styles.splitDetail}` : styles.splitList
      }`}
    >
      <div ref={listRef} className={styles.list}>
        {list}
      </div>
      <div className={styles.pane}>
        {picked && (
          <button type="button" className={styles.back} onClick={() => guard(onBack)}>
            <ChevronLeftIcon fontSize="small" />
            До списку
          </button>
        )}
        {detail || <p className={styles.paneEmpty}>{emptyText}</p>}
      </div>
    </div>
  )
}

export function ListRow({ motionId, media, title, meta, badge, selected, onSelect }) {
  const { guard } = useExpandableCard()
  return (
    <button
      type="button"
      data-motion-id={motionId}
      className={styles.listRow}
      aria-current={selected}
      onClick={() => guard(onSelect)}
    >
      {media && <span className={styles.listMedia}>{media}</span>}
      <span className={styles.listBody}>
        <span className={styles.listTitle}>{title}</span>
        {meta && <span className={styles.listMeta}>{meta}</span>}
      </span>
      {badge}
    </button>
  )
}
