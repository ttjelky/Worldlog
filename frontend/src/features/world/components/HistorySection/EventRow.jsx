import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Star as StarIcon } from '../../../../shared/components/PixelIcon/icons'
import { BoardRow } from '../shared/ItemsView'
import { RowActions } from '../shared/ItemActions'
import LocationBadgeText from '../shared/LocationBadgeText'
import ui from '../shared/window.module.css'
import { dayParts, typeLabels } from './historyMeta'
import styles from './HistorySection.module.css'

export function EventDate({ date }) {
  const { day, month } = dayParts(date)
  return (
    <span className={styles.date}>
      <span className={styles.dateDay}>{day}</span>
      <span className={styles.dateMonth}>{month}</span>
    </span>
  )
}

export function ImportantMark() {
  return (
    <span className={styles.important} role="img" aria-label="Важлива подія" title="Важлива подія">
      <StarIcon sx={{ fontSize: 16 }} />
    </span>
  )
}

export default function EventRow({
  event: h,
  worldId,
  locations,
  canEdit,
  onOpen,
  onEdit,
  onDelete,
}) {
  const details = [
    typeLabels[h.event_type] || typeLabels.other,
    h.game_day != null && `день ${h.game_day}`,
  ].filter(Boolean)

  return (
    <BoardRow label={h.title} onOpen={onOpen}>
      <EventDate date={h.date} />
      <div className={ui.boardBody}>
        <div className={ui.boardTitle}>
          <LocationBadgeText text={h.title} worldId={worldId} locations={locations} />
          {h.is_important && <ImportantMark />}
        </div>
        <div className={ui.boardText}>{details.join(', ')}</div>
      </div>
      {h.image_url && <img className={styles.rowPhoto} src={h.image_url} alt="" loading="lazy" />}
      {canEdit && (
        <RowActions
          actions={[
            {
              label: 'Редагувати подію',
              icon: <EditOutlinedIcon fontSize="small" />,
              onClick: onEdit,
            },
            {
              label: 'Видалити подію',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        />
      )}
    </BoardRow>
  )
}
