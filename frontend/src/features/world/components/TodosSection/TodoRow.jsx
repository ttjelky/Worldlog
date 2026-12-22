import { Checkbox, IconButton } from '@mui/material'
import CalendarTodayIcon from '@mui/icons-material/CalendarToday'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { FolderOutlined as FolderOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import LocationBadgeText from '../shared/LocationBadgeText'
import { priorities } from './todoMeta'
import styles from './TodosSection.module.css'

export default function TodoRow({
  todo: t,
  projectName,
  worldId,
  locations,
  canEdit,
  onToggle,
  onEdit,
  onDelete,
}) {
  const [dot, label] = priorities[t.priority] || priorities.medium
  const isOverdue = !t.is_done && t.due_date && isOverdueDate(t.due_date)
  return (
    <div
      data-slot-id={t.id}
      className={`${styles.todoItem} ${t.is_done ? styles.todoItemDone : ''}`}
      onClick={canEdit ? () => onToggle(t) : undefined}
      onKeyDown={
        canEdit
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onToggle(t)
              }
            }
          : undefined
      }
      role={canEdit ? 'checkbox' : undefined}
      aria-checked={canEdit ? !!t.is_done : undefined}
      tabIndex={canEdit ? 0 : undefined}
      style={canEdit ? undefined : { cursor: 'default' }}
    >
      <Checkbox
        className={styles.todoCheckbox}
        checked={t.is_done}
        disabled={!canEdit}
        onClick={(e) => e.stopPropagation()}
        onChange={() => {
          if (canEdit) onToggle(t)
        }}
        size="small"
      />
      <div className={styles.todoText}>
        <div className={styles.todoTitleRow}>
          <div className={styles.todoTitle}>
            <LocationBadgeText text={t.title} worldId={worldId} locations={locations} />
          </div>
        </div>
        {t.description && (
          <div className={styles.todoDesc}>
            <LocationBadgeText text={t.description} worldId={worldId} locations={locations} small />
          </div>
        )}
      </div>
      <div className={styles.todoChips}>
        {projectName && (
          <span className={styles.projectChip} title={`Проєкт: ${projectName}`}>
            <FolderOutlinedIcon sx={{ fontSize: 12 }} />
            {projectName}
          </span>
        )}
        {t.due_date && (
          <span
            className={`${styles.dueChip} ${isOverdue ? styles.dueChipOverdue : ''}`}
            title={
              isOverdue
                ? `Прострочено: ${formatLocalDate(t.due_date)}`
                : formatLocalDate(t.due_date)
            }
          >
            <CalendarTodayIcon sx={{ fontSize: 12 }} />
            {formatLocalDate(t.due_date, { day: 'numeric', month: 'short' })}
          </span>
        )}
        <span className={styles.priorityChip}>
          <span className={styles.priorityDot} style={{ background: dot }} />
          {label}
        </span>
      </div>
      {canEdit && (
        <div className={styles.rowActions}>
          <IconButton
            size="small"
            aria-label="Редагувати завдання"
            onClick={(e) => {
              e.stopPropagation()
              onEdit(t)
            }}
          >
            <EditOutlinedIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label="Видалити завдання"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(t)
            }}
          >
            <DeleteOutlinedIcon fontSize="small" />
          </IconButton>
        </div>
      )}
    </div>
  )
}
