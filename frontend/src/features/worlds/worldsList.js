export const SORT_OPTIONS = [
  { value: 'newest', label: 'Спочатку нові' },
  { value: 'oldest', label: 'Спочатку старі' },
  { value: 'name', label: 'За назвою' },
  { value: 'progress', label: 'За прогресом' },
]

const progress = (w) => (w.todos_count ? w.todos_done / w.todos_count : 0)

const SORTERS = {
  newest: (a, b) => (b.created_at || '').localeCompare(a.created_at || ''),
  oldest: (a, b) => (a.created_at || '').localeCompare(b.created_at || ''),
  name: (a, b) => (a.name || '').localeCompare(b.name || '', 'uk'),
  progress: (a, b) => progress(b) - progress(a),
}

/** Останній відкритий світ, а якщо такого немає, найновіший. */
export function pickCurrentWorld(worlds, lastWorldId) {
  return worlds.find((w) => String(w.id) === String(lastWorldId)) || worlds[0] || null
}

export function selectWorlds(worlds, { search = '', sort = 'newest' } = {}) {
  const q = search.trim().toLowerCase()
  const matches = (w) =>
    [w.name, w.description, w.seed].some((field) => (field || '').toLowerCase().includes(q))
  return (q ? worlds.filter(matches) : [...worlds]).sort(SORTERS[sort] || SORTERS.newest)
}

/** Найближчі незавершені задачі: спершу з дедлайном, далі за порядком у світі. */
export function pickNextTodos(todos, limit = 3) {
  const due = (t) => t.due_date || '9999'
  return todos
    .filter((t) => !t.is_done)
    .sort((a, b) => due(a).localeCompare(due(b)) || (a.order ?? 0) - (b.order ?? 0))
    .slice(0, limit)
}
