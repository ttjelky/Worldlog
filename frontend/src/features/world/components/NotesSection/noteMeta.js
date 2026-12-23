export const empty = { title: '', content: '', tags: '', color: '' }

export const NOTE_COLORS = [
  { value: '', label: 'Без кольору' },
  { value: '#E07A5F', label: 'Корал' },
  { value: '#E9C46A', label: 'Золото' },
  { value: '#52B788', label: 'Смарагд' },
  { value: '#4EA8DE', label: 'Небо' },
  { value: '#B5838D', label: 'Аметист' },
]

export const parseTags = (tags) =>
  tags
    ? tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : []

export const toForm = (n) => ({
  title: n.title,
  content: n.content || '',
  tags: n.tags || '',
  color: n.color || '',
})

// Заголовок — один рядок: вставлені переноси зливаємо в пробіли.
export const cleanTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()
