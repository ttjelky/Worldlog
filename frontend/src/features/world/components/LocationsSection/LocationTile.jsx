import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { BoardRow } from '../shared/ItemsView'
import { RowActions } from '../shared/ItemActions'
import { categoryLabel, dimensionLabel } from '../shared/locationData'
import ui from '../shared/window.module.css'
import { locationCover } from './locationMeta'
import styles from './LocationsSection.module.css'

export default function LocationTile({
  location: l,
  canEdit,
  onOpen,
  onEdit,
  onDelete,
  onCopyCoords,
}) {
  const dim = l.dimension || 'overworld'
  return (
    <BoardRow label={l.name} onOpen={onOpen} className={styles.locTile}>
      <img
        className={styles.locThumb}
        src={locationCover(l)}
        alt=""
        loading="lazy"
        decoding="async"
      />
      <div className={styles.locBody}>
        <div className={ui.boardTitle}>{l.name}</div>
        <div className={styles.meta}>
          {categoryLabel(l.category)}
          {dim !== 'overworld' ? `, ${dimensionLabel(dim)}` : ''}
          <span className={styles.coords}>
            {l.x} {l.y} {l.z}
          </span>
        </div>
      </div>
      <RowActions
        className={styles.tileActions}
        actions={[
          {
            label: 'Скопіювати координати',
            icon: <ContentCopyIcon fontSize="small" />,
            onClick: onCopyCoords,
          },
          ...(canEdit
            ? [
                {
                  label: 'Редагувати локацію',
                  icon: <EditOutlinedIcon fontSize="small" />,
                  onClick: onEdit,
                },
                {
                  label: 'Видалити локацію',
                  icon: <DeleteOutlinedIcon fontSize="small" />,
                  onClick: onDelete,
                  danger: true,
                },
              ]
            : []),
        ]}
      />
    </BoardRow>
  )
}
