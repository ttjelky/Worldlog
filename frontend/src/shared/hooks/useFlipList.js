import { useCallback, useLayoutEffect, useRef } from 'react'

// FLIP-анімація для списків і дощок: викликати snapshot() перед зміною стану,
// після перерендеру елементи з [data-slot-id] плавно перелітають на нові позиції.
export function useFlipList(containerRef, deps, selector = '[data-slot-id]') {
  const snapshotRef = useRef(null)

  const snapshot = useCallback(() => {
    const root = containerRef.current
    if (!root) return
    const map = {}
    root.querySelectorAll(selector).forEach((el) => {
      const key = el.dataset.slotId
      if (key) map[key] = el.getBoundingClientRect()
    })
    snapshotRef.current = map
  }, [containerRef, selector])

  useLayoutEffect(() => {
    const snap = snapshotRef.current
    if (!snap) return
    snapshotRef.current = null
    const root = containerRef.current
    if (!root) return
    const moves = []
    root.querySelectorAll(selector).forEach((el) => {
      const before = snap[el.dataset.slotId]
      if (!before) return
      const after = el.getBoundingClientRect()
      const dx = before.left - after.left
      const dy = before.top - after.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
      moves.push({ el, dx, dy })
    })
    if (moves.length === 0) return
    moves.forEach(({ el, dx, dy }) => {
      el.style.willChange = 'transform'
      el.style.transition = 'none'
      el.style.transform = `translate(${dx}px, ${dy}px)`
    })
    // Форсуємо reflow перед запуском CSS transition
    void document.body.offsetHeight
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        moves.forEach(({ el }) => {
          el.style.transition = 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
          el.style.transform = ''
          const cleanup = () => {
            el.style.transition = ''
            el.style.willChange = ''
            el.removeEventListener('transitionend', cleanup)
          }
          el.addEventListener('transitionend', cleanup)
        })
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return snapshot
}
