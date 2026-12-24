import { Checkbox } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import { RowActions } from '../shared/ItemActions'
import LocationBadgeText from '../shared/LocationBadgeText'
import ui from '../shared/window.module.css'
import { priorities } from './projectMeta'
import styles from './ProjectsSection.module.css'

export default function ProjectTodoRow({
  todo: t,
  worldId,
  locations,
  canEdit,
  dnd,
  onOpen,
  onToggle,
  onDelete,
}) {
  const [dot, label] = priorities[t.priority] || priorities.medium
  const showPriority = t.priority === 'high' || t.priority === 'urgent'
  const overdue = !t.is_done && isOverdueDate(t.due_date)

  return (
    <div
      data-row=""
      data-motion-id={t.id}
      className={`${styles.todoItem} ${t.is_done ? styles.todoItemDone : ''} ${
        dnd.drag?.id === t.id ? styles.todoDragging : ''
      } ${dnd.drag?.over === t.id ? styles.todoDragOver : ''}`}
      draggable={dnd.enabled}
      onDragStart={dnd.enabled ? (e) => dnd.onDragStart(e, t.id) : undefined}
      onDragOver={dnd.enabled ? (e) => dnd.onDragOver(e, t.id) : undefined}
      onDrop={dnd.enabled ? (e) => dnd.onDrop(e, t.id) : undefined}
      onDragEnd={dnd.onDragEnd}
      role="group"
      aria-label={t.title}
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        onOpen()
      }}
    >
      {dnd.enabled && <DragIndicatorIcon className={styles.dragHandle} aria-hidden="true" />}
      <Checkbox
        checked={t.is_done}
        onClick={(e) => e.stopPropagation()}
        onChange={canEdit ? onToggle : undefined}
        disabled={!canEdit}
        size="small"
        inputProps={{ 'aria-label': `Виконано: ${t.title}` }}
        className={styles.todoCheckbox}
      />
      <div className={styles.todoMain}>
        <span className={styles.todoTitle}>
          <LocationBadgeText text={t.title} worldId={worldId} locations={locations} small />
        </span>
        {t.description && (
          <span className={styles.todoMeta}>
            <LocationBadgeText text={t.description} worldId={worldId} locations={locations} small />
          </span>
        )}
        {!t.is_done && (showPriority || t.due_date || t.assigned_player_name) && (
          <span className={styles.todoMeta}>
            {showPriority && (
              <span className={styles.priority}>
                <span className={styles.miniDot} style={{ background: dot }} />
                {label}
              </span>
            )}
            {t.due_date && (
              <span className={overdue ? ui.error : undefined}>
                {overdue ? 'Прострочено: ' : 'До '}
                {formatLocalDate(t.due_date, { day: 'numeric', month: 'short' })}
              </span>
            )}
            {t.assigned_player_name && <span>{t.assigned_player_name}</span>}
          </span>
        )}
      </div>
      {canEdit && (
        <RowActions
          actions={[
            {
              label: 'Видалити задачу',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        />
      )}
    </div>
  )
}
