import { ChevronLeft as ChevronLeftIcon } from '../../../../shared/components/PixelIcon/icons'
import { useExpandableCard } from './expandableCardContext'
import styles from './window.module.css'

/**
 * Розділ у вікні: зліва список, справа вибраний елемент.
 * На телефоні видно щось одне: picked — користувач сам відкрив елемент.
 */
export default function SplitView({ list, detail, picked, onBack, emptyText }) {
  const { guard } = useExpandableCard()
  return (
    <div
      className={`wl-split ${styles.split} ${
        picked ? `wl-split-detail ${styles.splitDetail}` : styles.splitList
      }`}
    >
      <div className={styles.list}>{list}</div>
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

export function ListRow({ media, title, meta, badge, selected, onSelect }) {
  const { guard } = useExpandableCard()
  return (
    <button
      type="button"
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
