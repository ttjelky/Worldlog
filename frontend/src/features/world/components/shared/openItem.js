import { useEffect, useRef } from 'react'
import { useExpandableCard } from './expandableCardContext'

const OPEN_ITEM_EVENT = 'worldlog:open-item'
// Вікно, з якого переходять, спершу згасає (див. CLOSE_MS в ExpandableCard)
const OPEN_DELAY_MS = 200

/** Відкрити запис в іншій картці. false — такої картки на дошці немає. */
export function openItem(type, id) {
  const detail = { type, id, handled: false }
  window.dispatchEvent(new CustomEvent(OPEN_ITEM_EVENT, { detail }))
  return detail.handled
}

/** Картка на дошці відкриває свої записи: onOpen(id, type). */
export function useOpenItem(types, onOpen) {
  const { modal } = useExpandableCard()
  const latest = useRef(null)
  useEffect(() => {
    latest.current = { types, onOpen }
  })
  useEffect(() => {
    if (modal) return undefined
    let timer
    const onEvent = ({ detail }) => {
      if (detail.handled || !latest.current.types.includes(detail.type)) return
      detail.handled = true
      clearTimeout(timer)
      timer = setTimeout(() => latest.current.onOpen(detail.id, detail.type), OPEN_DELAY_MS)
    }
    window.addEventListener(OPEN_ITEM_EVENT, onEvent)
    return () => {
      clearTimeout(timer)
      window.removeEventListener(OPEN_ITEM_EVENT, onEvent)
    }
  }, [modal])
}
