export const priorities = {
  low: ['#2F9E5A', 'Низький'],
  medium: ['#D08A00', 'Середній'],
  high: ['#E2682C', 'Високий'],
  urgent: ['#E0443E', 'Терміновий'],
}

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']

export const toForm = (t) => ({
  priority: t.priority || 'medium',
  due_date: t.due_date || '',
  project: t.project ? String(t.project) : '',
  assigned_player: t.assigned_player ? String(t.assigned_player) : '',
})

export const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1)

export const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1)

export const monthLabel = (d) => {
  const s = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' }).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}
