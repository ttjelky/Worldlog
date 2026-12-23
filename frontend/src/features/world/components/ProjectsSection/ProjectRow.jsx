import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import { BoardRow } from '../shared/ItemsView'
import { RowActions } from '../shared/ItemActions'
import LocationBadgeText from '../shared/LocationBadgeText'
import ui from '../shared/window.module.css'
import { calcStatus, projectSummary } from './projectMeta'
import styles from './ProjectsSection.module.css'

export default function ProjectRow({
  project: p,
  worldId,
  locations,
  canEdit,
  onOpen,
  onEdit,
  onDelete,
}) {
  const status = calcStatus(p.todos_count ?? 0, p.todos_done ?? 0)
  const overdue = p.due_date && status !== 'completed' && isOverdueDate(p.due_date)

  return (
    <BoardRow data-motion-id={p.id} label={p.title} onOpen={onOpen}>
      <div className={ui.boardBody}>
        <div className={ui.boardTitle}>
          <LocationBadgeText text={p.title} worldId={worldId} locations={locations} />
        </div>
        {(p.todos_count ?? 0) > 0 && (
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: `${p.progress ?? 0}%` }} />
          </div>
        )}
        <div className={styles.rowMeta}>
          <span>{projectSummary(p)}</span>
          {p.due_date && status !== 'completed' && (
            <span className={overdue ? ui.error : undefined}>
              {overdue ? 'Прострочено: ' : 'До '}
              {formatLocalDate(p.due_date, { day: 'numeric', month: 'short' })}
            </span>
          )}
        </div>
      </div>
      {canEdit && (
        <RowActions
          actions={[
            {
              label: 'Редагувати проєкт',
              icon: <EditOutlinedIcon fontSize="small" />,
              onClick: onEdit,
            },
            {
              label: 'Видалити проєкт',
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
