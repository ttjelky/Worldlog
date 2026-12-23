import { plural } from '../../../../shared/utils/plural'

export const ideaStatus = {
  open: ['#7DD3FC', 'Відкрита'],
  accepted: ['#2F9E5A', 'Прийнята'],
  rejected: ['#E0443E', 'Відхилена'],
}

/** Підпис у списку вікна. Нуль голосів нічого не каже, тож його не пишемо. */
export const ideaListMeta = ({ status, votes = 0 }) => {
  const label = ideaStatus[status || 'open'][1]
  return votes > 0 ? `${label} · ${votes} ${plural(votes, ['голос', 'голоси', 'голосів'])}` : label
}

export const emptyIdea = { title: '', content: '', status: 'open' }

export const cleanIdeaTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()

export const toForm = (t) => ({
  title: t.title,
  content: t.content || '',
  status: t.status || 'open',
})
