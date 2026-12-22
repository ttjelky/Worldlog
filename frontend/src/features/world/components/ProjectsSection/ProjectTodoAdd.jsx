import { IconButton } from '@mui/material'
import { Add as AddIcon } from '../../../../shared/components/PixelIcon/icons'
import { priorities, priorityCycle } from './projectMeta'
import styles from './ProjectsSection.module.css'

export default function ProjectTodoAdd({
  title,
  setTitle,
  priority,
  setPriority,
  due,
  setDue,
  saving,
  onAdd,
}) {
  const [prioDot, prioLabel] = priorities[priority] || priorities.medium

  return (
    <div className={styles.todoAdd}>
      <input
        type="text"
        className={styles.quickInput}
        placeholder="Нове завдання…"
        aria-label="Нове завдання"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onAdd()}
      />
      <button
        type="button"
        className={styles.priorityCycle}
        title={`Пріоритет: ${prioLabel} (натисни, щоб змінити)`}
        aria-label={`Пріоритет нового завдання: ${prioLabel}`}
        onClick={() =>
          setPriority(priorityCycle[(priorityCycle.indexOf(priority) + 1) % priorityCycle.length])
        }
      >
        <span className={styles.priorityDot} style={{ background: prioDot }} />
        {prioLabel}
      </button>
      <input
        type="date"
        className={styles.quickDue}
        aria-label="Дедлайн нового завдання"
        title="Дедлайн нового завдання"
        value={due}
        onChange={(e) => setDue(e.target.value)}
      />
      <IconButton
        className={styles.todoAddBtn}
        onClick={onAdd}
        disabled={!title.trim() || saving}
        aria-label="Додати завдання"
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </div>
  )
}
