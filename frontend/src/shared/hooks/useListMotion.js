import { useLayoutEffect, useRef } from 'react'

const MOVE_MS = 260
const FADE_MS = 180
// Перше завантаження: рядки з'являються один за одним, але лише перший екран
const ENTER_STEP_MS = 28
const ENTER_ITEMS = 10
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
// Довгі списки міняємо одразу: сотня рядків у русі лише заважає
const MAX_ITEMS = 80

const canAnimate = () =>
  typeof Element.prototype.animate === 'function' &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function measure(root) {
  const items = new Map()
  root.querySelectorAll('[data-motion-id]').forEach((el) => {
    items.set(el.dataset.motionId, {
      el,
      left: el.offsetLeft,
      top: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
    })
  })
  return items
}

// React уже прибрав елемент, тож згасає його копія на тому самому місці
function fadeOut(root, { el, left, top, width, height }) {
  const ghost = el.cloneNode(true)
  ghost.removeAttribute('data-motion-id')
  ghost.setAttribute('aria-hidden', 'true')
  ghost.inert = true
  Object.assign(ghost.style, {
    position: 'absolute',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    margin: '0',
    boxSizing: 'border-box',
    pointerEvents: 'none',
  })
  root.appendChild(ghost)
  const animation = ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.97)' }], {
    duration: FADE_MS,
    easing: 'ease-out',
    fill: 'forwards',
  })
  animation.onfinish = () => ghost.remove()
  animation.oncancel = () => ghost.remove()
}

/**
 * Плавні зміни списку: щойно завантажені рядки з'являються по черзі, нові елементи проявляються, прибрані згасають, решта
 * переїжджає на свої місця. Елементи позначені data-motion-id, а сам список
 * має position: relative, бо позиції рахуємо від нього.
 */
export function useListMotion(rootRef) {
  const previous = useRef({ root: null, items: new Map() })
  const moves = useRef(new WeakMap())

  // Без залежностей: позиції треба знати станом на останній рендер
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) {
      previous.current = { root: null, items: new Map() }
      return
    }
    const sameRoot = previous.current.root === root
    const before = sameRoot ? previous.current.items : new Map()
    const items = measure(root)
    previous.current = { root, items }

    const sameOrder = [...before.keys()].join() === [...items.keys()].join()
    if (sameOrder || !canAnimate()) return
    if (before.size === 0) {
      if (!sameRoot) return
      ;[...items.values()].slice(0, ENTER_ITEMS).forEach(({ el }, i) => {
        el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1 }], {
          duration: MOVE_MS,
          delay: i * ENTER_STEP_MS,
          easing: EASING,
          fill: 'backwards',
        })
      })
      return
    }
    if (Math.max(before.size, items.size) > MAX_ITEMS) return

    items.forEach((now, id) => {
      const old = before.get(id)
      if (!old) {
        now.el.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1 }], {
          duration: MOVE_MS,
          easing: EASING,
        })
        return
      }
      // Елемент міг ще не доїхати після попередньої зміни
      const running = moves.current.get(now.el)
      const shift =
        running?.playState === 'running'
          ? new DOMMatrix(getComputedStyle(now.el).transform)
          : { e: 0, f: 0 }
      running?.cancel()
      const dx = old.left - now.left + shift.e
      const dy = old.top - now.top + shift.f
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
      moves.current.set(
        now.el,
        now.el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
          duration: MOVE_MS,
          easing: EASING,
        }),
      )
    })
    before.forEach((old, id) => {
      if (!items.has(id)) fadeOut(root, old)
    })
  })
}
