export const statusLabels = {
  draft: 'Чернетка',
  planning: 'Планування',
  in_progress: 'В процесі',
  completed: 'Завершено',
}

export const statusColors = {
  draft: '#B0B0B0',
  planning: '#FFE29A',
  in_progress: '#7DD3FC',
  completed: '#8FE3A0',
}

export const priorities = {
  low: ['#B7EAC7', 'Низький'],
  medium: ['#FFE29A', 'Середній'],
  high: ['#FFB199', 'Високий'],
  urgent: ['#FF8A80', 'Терміновий'],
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
