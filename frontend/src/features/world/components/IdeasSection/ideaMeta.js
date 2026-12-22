export const ideaStatus = {
  open: ['#7DD3FC', 'Відкрита'],
  accepted: ['#8FE3A0', 'Прийнята'],
  rejected: ['#FF8A80', 'Відхилена'],
}

export const statusOrder = ['open', 'accepted', 'rejected']

export const emptyIdea = { title: '', content: '', status: 'open' }

export const cleanIdeaTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()
