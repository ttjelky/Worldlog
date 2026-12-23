import { Checkbox } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import { RowActions } from '../shared/ItemActions'
import LocationBadgeText from '../shared/LocationBadgeText'
import ui from '../shared/window.module.css'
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
  const showPriority = t.priority === 'high' || t.priority === 'urgent'
  // У виконаної задачі подробиці вже не потрібні
  const hasMeta = !t.is_done && (projectName || t.due_date || showPriority)
  return (
    <div
      data-row=""
      data-motion-id={t.id}
      className={`${styles.todoItem} ${t.is_done ? styles.todoItemDone : ''}`}
      onClick={canEdit ? () => onToggle(t) : undefined}
      onKeyDown={
        canEdit
          ? (e) => {
              if (e.target !== e.currentTarget) return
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
      {hasMeta && (
        <div className={styles.todoMeta}>
          {projectName && <span title={`Проєкт: ${projectName}`}>{projectName}</span>}
          {t.due_date && (
            <span className={isOverdue ? ui.error : undefined}>
              {isOverdue ? 'Прострочено: ' : 'До '}
              {formatLocalDate(t.due_date, { day: 'numeric', month: 'short' })}
            </span>
          )}
          {showPriority && (
            <span className={styles.priority}>
              <span className={styles.priorityDot} style={{ background: dot }} />
              {label}
            </span>
          )}
        </div>
      )}
      {canEdit && (
        <RowActions
          actions={[
            {
              label: 'Редагувати задачу',
              icon: <EditOutlinedIcon fontSize="small" />,
              onClick: () => onEdit(t),
            },
            {
              label: 'Видалити задачу',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: () => onDelete(t),
              danger: true,
            },
          ]}
        />
      )}
    </div>
  )
}
