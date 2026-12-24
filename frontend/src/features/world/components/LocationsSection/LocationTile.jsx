import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import { BoardRow } from '../shared/ItemsView'
import { RowActions } from '../shared/ItemActions'
import { categoryLabel, dimensionLabel } from '../shared/locationData'
import LocationPhoto from './LocationPhoto'
import { locationCover } from './locationMeta'
import styles from './LocationsSection.module.css'

export default function LocationTile({ location: l, canEdit, onOpen, onDelete, onCopyCoords }) {
  const dim = l.dimension || 'overworld'
  return (
    <BoardRow data-motion-id={l.id} label={l.name} onOpen={onOpen} className={styles.locTile}>
      <LocationPhoto src={locationCover(l)} />
      <div className={styles.locBody}>
        <div className={styles.locName}>{l.name}</div>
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
