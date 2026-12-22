import {
  formatLocalDate,
  todayLocal,
  toLocalISODate,
  tomorrowLocal,
} from '../../../../shared/utils/dates'

export const priorities = {
  low: ['#B7EAC7', 'Низький'],
  medium: ['#FFE29A', 'Середній'],
  high: ['#FFB199', 'Високий'],
  urgent: ['#FF8A80', 'Терміновий'],
}

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']

export const empty = {
  title: '',
  description: '',
  priority: 'medium',
  due_date: '',
  project: '',
  assigned_player: '',
}

export const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1)

export const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1)

export const nextWeekLocal = () => {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return toLocalISODate(d)
}

export const monthLabel = (d) => {
  const s = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' }).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function formatDueTriggerLabel(iso) {
  if (!iso) return 'Дедлайн'
  if (iso === todayLocal()) return 'Сьогодні'
  if (iso === tomorrowLocal()) return 'Завтра'
  return formatLocalDate(iso, { day: 'numeric', month: 'short' })
}

export function cleanTodoPayload(form) {
  return {
    title: (form.title || '').trim(),
    description: form.description || '',
    priority: form.priority || 'medium',
    due_date: form.due_date || null,
    project: form.project ? Number(form.project) : null,
    assigned_player: form.assigned_player ? Number(form.assigned_player) : null,
  }
}
