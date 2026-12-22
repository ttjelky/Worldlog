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

// Редактор нотатки в дусі Notion/Apple Notes — показується в ТІЙ САМІЙ
// розгорнутій модалці замість перегляду: жодних рамок-інпутів, назва й зміст
// пишуться прямо в тексті нотатки.
export const titleTextStyle = {
  fontSize: 'clamp(24px, 4vw, 36px)',
  fontWeight: 500,
  letterSpacing: '-0.03em',
  lineHeight: 1.15,
  color: 'var(--card-ink)',
}

export const contentTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'var(--card-muted)',
}

// Заголовок — один рядок: переноси з contenteditable зливаємо в пробіли.
export const cleanTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()
