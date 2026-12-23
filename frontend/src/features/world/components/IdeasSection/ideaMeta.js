export const ideaStatus = {
  open: ['#7DD3FC', 'Відкрита'],
  accepted: ['#2F9E5A', 'Прийнята'],
  rejected: ['#E0443E', 'Відхилена'],
}

export const emptyIdea = { title: '', content: '', status: 'open' }

export const cleanIdeaTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()

export const toForm = (t) => ({
  title: t.title,
  content: t.content || '',
  status: t.status || 'open',
})
