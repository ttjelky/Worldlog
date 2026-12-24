import { useCallback, useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../../../shared/utils/motion'
import sharedStyles from './section.module.css'

const COLLAPSE_MS = 260
const BOTTOM_SPACE = 24

/**
 * Тримає висоту картки на дошці, поки в ній розкрито рядок додавання: інакше
 * коротка картка росла б і зсувала все, що під нею. Росте вона лише тоді, коли
 * кнопкам рядка бракує місця. Повертає функцію, яку викликають до розкриття.
 */
export function useCardHeightLock({ formRef, optionsRef, expanded, enabled }) {
  const locked = useRef(null)
  const timer = useRef(null)

  const lock = useCallback(() => {
    clearTimeout(timer.current)
    if (!enabled || locked.current) return
    const card = formRef.current?.closest(`.${sharedStyles.card}`)
    if (!card || card.closest('.wl-section-window')) return
    const { top, height } = card.getBoundingClientRect()
    const needed =
      formRef.current.getBoundingClientRect().bottom -
      top +
      (optionsRef.current?.offsetHeight ?? 0) +
      BOTTOM_SPACE
    card.style.height = `${Math.max(height, needed)}px`
    locked.current = card
  }, [enabled, formRef, optionsRef])

  useEffect(() => {
    if (expanded || !locked.current) return undefined
    timer.current = setTimeout(() => {
      const card = locked.current
      locked.current = null
      const from = card.getBoundingClientRect().height
      card.style.height = ''
      const to = card.getBoundingClientRect().height
      if (Math.abs(from - to) < 2 || !card.animate || prefersReducedMotion()) return
      card.animate([{ height: `${from}px` }, { height: `${to}px` }], {
        duration: 240,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      })
    }, COLLAPSE_MS)
    return () => clearTimeout(timer.current)
  }, [expanded])

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (locked.current) locked.current.style.height = ''
      locked.current = null
    },
    [],
  )

  return lock
}
