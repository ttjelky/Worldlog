export const empty = { title: '', url: '', description: '', tags: '' }

export const parseTags = (tags) =>
  tags
    ? tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : []

export function normalizeUrl(url) {
  const t = (url || '').trim()
  if (!t) return t
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(t)) return t
  return `https://${t}`
}

export function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
