import { IconButton } from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { useExpandableCard } from '../shared/expandableCardContext'
import { categoryLabel, dimensionLabel } from '../shared/locationData'
import { locationStock } from './locationMeta'
import styles from './LocationsSection.module.css'

export default function LocationTile({ location: l, canEdit, onEdit, onDelete, onCopyCoords }) {
  const { open } = useExpandableCard()
  const dim = l.dimension || 'overworld'
  return (
    <article className={styles.locTile}>
      <div className={styles.locThumbArea}>
        <img
          className={styles.locThumb}
          src={l.screenshots?.[0]?.image || locationStock(l.category, l.id, dim)}
          alt={l.name}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className={styles.locBody}>
        <div className={styles.locTopRow}>
          <div className={styles.locName}>{l.name}</div>
          <span className={styles.catPill}>{categoryLabel(l.category)}</span>
        </div>
        <div className={styles.coords}>
          {l.x} {l.y} {l.z}
          {dim !== 'overworld' ? ` · ${dimensionLabel(dim)}` : ''}
        </div>
        {l.description && <div className={styles.desc}>{l.description}</div>}
      </div>
      <footer className={styles.locFooter}>
        <IconButton
          className={styles.actionBtn}
          aria-label="Скопіювати координати"
          title="Скопіювати координати"
          onClick={(e) => {
            e.stopPropagation()
            onCopyCoords(l)
          }}
        >
          <ContentCopyIcon fontSize="small" />
        </IconButton>
        {canEdit && (
          <>
            <IconButton
              className={styles.actionBtn}
              aria-label="Редагувати локацію"
              onClick={(e) => {
                e.stopPropagation()
                onEdit(l, { fromTile: true })
                open()
              }}
            >
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton
              className={styles.actionBtn}
              aria-label="Видалити локацію"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(l)
              }}
            >
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </>
        )}
      </footer>
    </article>
  )
}
