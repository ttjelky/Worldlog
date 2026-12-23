export const statusLabels = {
  draft: 'Чернетка',
  planning: 'Планування',
  in_progress: 'В процесі',
  completed: 'Завершено',
}

export const priorities = {
  low: ['#2F9E5A', 'Низький'],
  medium: ['#D08A00', 'Середній'],
  high: ['#E2682C', 'Високий'],
  urgent: ['#E0443E', 'Терміновий'],
}

export const priorityCycle = ['medium', 'high', 'urgent', 'low']

export function calcStatus(todosCount, doneCount) {
  if (todosCount === 0) return 'draft'
  if (doneCount === 0) return 'planning'
  if (doneCount < todosCount) return 'in_progress'
  return 'completed'
}

export const emptyProject = { title: '', description: '', due_date: '' }
export const cleanProjectTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()

export const toForm = (p) => ({
  title: p.title,
  description: p.description || '',
  due_date: p.due_date || '',
})

export const projectSummary = (p) => {
  const total = p.todos_count ?? 0
  const done = p.todos_done ?? 0
  return total ? `${statusLabels[calcStatus(total, done)]} · ${done} з ${total}` : 'Ще без задач'
}
