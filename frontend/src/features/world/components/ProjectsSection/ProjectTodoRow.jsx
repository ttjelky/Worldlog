import { Checkbox, IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { DragIndicator as DragIndicatorIcon } from '../../../../shared/components/PixelIcon/icons'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import LocationBadgeText from '../shared/LocationBadgeText'
import { priorities } from './projectMeta'
import styles from './ProjectsSection.module.css'

export default function ProjectTodoRow({
  todo: t,
  worldId,
  locations,
  canEdit,
  dnd,
  onToggle,
  onEdit,
  onDelete,
}) {
  const [dot, label] = priorities[t.priority] || priorities.medium
  const showPriority = t.priority && t.priority !== 'medium'
  const overdue = !t.is_done && isOverdueDate(t.due_date)

  return (
    <div
      data-slot-id={t.id}
      className={`${styles.todoItem} ${t.is_done ? styles.todoItemDone : ''} ${
        dnd.drag?.id === t.id ? styles.todoDragging : ''
      } ${dnd.drag?.over === t.id ? styles.todoDragOver : ''}`}
      draggable={dnd.enabled}
      onDragStart={dnd.enabled ? (e) => dnd.onDragStart(e, t.id) : undefined}
      onDragOver={dnd.enabled ? (e) => dnd.onDragOver(e, t.id) : undefined}
      onDrop={dnd.enabled ? (e) => dnd.onDrop(e, t.id) : undefined}
      onDragEnd={dnd.onDragEnd}
      onClick={canEdit ? onToggle : undefined}
      style={canEdit ? { cursor: 'pointer' } : undefined}
      role={canEdit ? 'checkbox' : undefined}
      aria-checked={canEdit ? t.is_done : undefined}
      tabIndex={canEdit ? 0 : undefined}
      onKeyDown={
        canEdit
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onToggle()
              }
            }
          : undefined
      }
    >
      {dnd.enabled && <DragIndicatorIcon className={styles.dragHandle} aria-hidden="true" />}
      <Checkbox
        checked={t.is_done}
        onClick={(e) => e.stopPropagation()}
        onChange={canEdit ? onToggle : undefined}
        disabled={!canEdit}
        size="small"
        className={styles.todoCheckbox}
      />
      <div className={styles.todoMain}>
        <span className={styles.todoTitle}>
          <LocationBadgeText text={t.title} worldId={worldId} locations={locations} small />
        </span>
        {t.description && (
          <span className={styles.todoMeta} style={{ opacity: 0.78 }}>
            <LocationBadgeText text={t.description} worldId={worldId} locations={locations} small />
          </span>
        )}
        {(showPriority || t.due_date || t.assigned_player_name) && (
          <span className={styles.todoMeta}>
            {showPriority && (
              <span className={styles.miniChip}>
                <span className={styles.miniDot} style={{ background: dot }} />
                {label}
              </span>
            )}
            {t.assigned_player_name && (
              <span className={styles.miniChip}>@{t.assigned_player_name}</span>
            )}
            {t.due_date && (
              <span
                className={`${styles.miniChip} ${overdue ? styles.dueOverdue : ''}`}
                title={
                  overdue
                    ? `Прострочено: ${formatLocalDate(t.due_date)}`
                    : formatLocalDate(t.due_date)
                }
              >
                {formatLocalDate(t.due_date, { day: 'numeric', month: 'short' })}
              </span>
            )}
          </span>
        )}
      </div>
      {canEdit && (
        <>
          <IconButton
            size="small"
            className={styles.todoDelete}
            aria-label="Редагувати завдання"
            onClick={(e) => {
              e.stopPropagation()
              onEdit()
            }}
          >
            <EditOutlinedIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            className={styles.todoDelete}
            aria-label="Видалити завдання"
            onClick={(e) => {
              e.stopPropagation()
              onDelete()
            }}
          >
            <DeleteOutlinedIcon fontSize="small" />
          </IconButton>
        </>
      )}
    </div>
  )
}
