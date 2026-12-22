// Подія «відкрити вікі-сторінку з графа»: слухає WikiSection (detail = { id, handled }).
export const OPEN_WIKI_PAGE_EVENT = 'worldlog:open-wiki-page'

export function openWikiPage(id) {
  const detail = { id, handled: false }
  window.dispatchEvent(new CustomEvent(OPEN_WIKI_PAGE_EVENT, { detail }))
  return detail.handled
}
