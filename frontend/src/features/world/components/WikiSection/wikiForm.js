import { cleanWikiTitle, INFOBOX_SCHEMAS } from './wikiSchemas'

export function isFormDirty(form, editingPage) {
  if (form.cover_image instanceof File || form.cover_image_clear) return true
  if (!editingPage) {
    return (
      cleanWikiTitle(form.title) !== '' ||
      (form.content || '').trim() !== '' ||
      (form.tags || '').trim() !== '' ||
      (form.world_date || '').trim() !== '' ||
      Object.values(form.infobox || {}).some((v) => String(v || '').trim() !== '')
    )
  }
  return (
    cleanWikiTitle(form.title) !== (editingPage.title || '').trim() ||
    form.page_type !== editingPage.page_type ||
    (form.content || '') !== (editingPage.content || '') ||
    (form.tags || '') !== (editingPage.tags || '') ||
    (form.world_date || '') !== (editingPage.world_date || '') ||
    JSON.stringify(form.infobox || {}) !== JSON.stringify(editingPage.infobox || {})
  )
}

export function buildWikiPayload(f) {
  const allowedKeys = new Set((INFOBOX_SCHEMAS[f.page_type] || []).map((field) => field.key))
  const infobox = Object.fromEntries(
    Object.entries(f.infobox || {}).filter(
      ([k, v]) => allowedKeys.has(k) && String(v || '').trim() !== '',
    ),
  )
  const hasFileOps = f.cover_image instanceof File || f.cover_image_clear
  if (hasFileOps) {
    const fd = new FormData()
    fd.append('title', cleanWikiTitle(f.title))
    fd.append('page_type', f.page_type)
    fd.append('emoji', f.emoji || '')
    fd.append('infobox', JSON.stringify(infobox))
    fd.append('tags', f.tags || '')
    fd.append('world_date', f.world_date || '')
    fd.append('content', f.content || '')
    if (f.cover_image instanceof File) fd.append('cover_image', f.cover_image)
    else if (f.cover_image_clear) fd.append('cover_image_clear', 'true')
    return fd
  }
  return {
    title: cleanWikiTitle(f.title),
    page_type: f.page_type,
    emoji: f.emoji || '',
    infobox,
    tags: f.tags,
    world_date: f.world_date,
    content: f.content,
  }
}

// Сторінки, що посилаються на активну через поля інфобокса.
export function findNestedChildren(pages, activePage) {
  if (!activePage) return []
  const title = activePage.title.toLowerCase()
  const out = []
  pages.forEach((p) => {
    if (p.id === activePage.id) return
    const inf = p.infobox || {}
    ;(INFOBOX_SCHEMAS[p.page_type] || []).forEach((field) => {
      const tokens = String(inf[field.key] || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
      if (tokens.some((t) => t === title)) out.push({ page: p, label: field.label })
    })
  })
  return out
}
