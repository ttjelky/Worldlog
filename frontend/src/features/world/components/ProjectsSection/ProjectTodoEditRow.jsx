import { IconButton } from '@mui/material'
import CheckIcon from '@mui/icons-material/Check'
import { priorities, priorityCycle } from './projectMeta'
import styles from './ProjectsSection.module.css'

export default function ProjectTodoEditRow({ form, setForm, saving, onSave, onCancel }) {
  return (
    <div className={styles.todoAdd} onClick={(e) => e.stopPropagation()}>
      <input
        type="text"
        className={styles.quickInput}
        value={form.title}
        onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && form.title.trim()) {
            onSave()
          } else if (e.key === 'Escape') {
            onCancel()
          }
        }}
        autoFocus
        aria-label="Назва завдання"
      />
      <button
        type="button"
        className={styles.priorityCycle}
        onClick={() =>
          setForm((f) => ({
            ...f,
            priority: priorityCycle[(priorityCycle.indexOf(f.priority) + 1) % priorityCycle.length],
          }))
        }
      >
        {(priorities[form.priority] || priorities.medium)[1]}
      </button>
      <input
        type="date"
        className={styles.quickDue}
        value={form.due_date}
        onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
        aria-label="Дедлайн завдання"
      />
      <IconButton
        size="small"
        className={styles.todoAddBtn}
        disabled={!form.title.trim() || saving}
        aria-label="Зберегти завдання"
        onClick={onSave}
      >
        <CheckIcon fontSize="small" />
      </IconButton>
    </div>
  )
}
