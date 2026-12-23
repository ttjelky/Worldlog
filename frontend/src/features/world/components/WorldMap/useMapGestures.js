import { useEffect, useRef } from 'react'
import { toWorld, zoomAt } from './mapModel'

const slopFor = (e) => (e.pointerType === 'touch' ? 9 : 4)

const hitOf = (target) => target.closest?.('[data-hit]')?.getAttribute('data-hit') ?? null
const isHandle = (hit) => hit !== null && /^(point|middle|image)/.test(hit)

/**
 * Миша й дотик: перетягування рухає мапу або ручку, колесо й два пальці масштабують,
 * короткий клік повертає те, на що натиснули, і місце у світі.
 */
export function useMapGestures({ svg, size, view, setView, onClick, onDrag, onHover }) {
  const latest = useRef(null)
  useEffect(() => {
    latest.current = { size, view, setView, onClick, onDrag, onHover }
  })

  useEffect(() => {
    if (!svg) return undefined
    const pointers = new Map()
    let gesture = null

    const local = (e) => {
      const rect = svg.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    const worldAt = (p) => toWorld(latest.current.view, latest.current.size, p.x, p.y)
    const startPinch = () => {
      const [a, b] = [...pointers.values()]
      gesture = {
        kind: 'pinch',
        view: latest.current.view,
        spread: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
      }
    }

    const down = (e) => {
      if (e.button) return
      const p = local(e)
      pointers.set(e.pointerId, p)
      if (pointers.size === 2) {
        startPinch()
        return
      }
      if (pointers.size > 2) return
      const hit = hitOf(e.target)
      gesture = {
        kind: isHandle(hit) ? 'handle' : 'pan',
        hit,
        view: latest.current.view,
        from: p,
        last: worldAt(p),
        slop: slopFor(e),
        moved: false,
      }
    }

    const move = (e) => {
      const p = local(e)
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p)
      if (!gesture) {
        if (e.pointerType !== 'touch' && svg.contains(e.target)) {
          latest.current.onHover(worldAt(p), hitOf(e.target))
        }
        return
      }
      if (gesture.kind === 'pinch') {
        const [a, b] = [...pointers.values()]
        if (!a || !b) return
        const { size: canvas } = latest.current
        const next = zoomAt(
          gesture.view,
          canvas,
          Math.hypot(a.x - b.x, a.y - b.y) / gesture.spread,
          gesture.mx,
          gesture.my,
        )
        latest.current.setView({
          k: next.k,
          x: next.x - ((a.x + b.x) / 2 - gesture.mx) / next.k,
          z: next.z - ((a.y + b.y) / 2 - gesture.my) / next.k,
        })
        return
      }
      const dx = p.x - gesture.from.x
      const dy = p.y - gesture.from.y
      if (!gesture.moved && Math.hypot(dx, dy) < gesture.slop) return
      gesture.moved = true
      if (gesture.kind === 'handle') {
        const at = worldAt(p)
        // Ручка середини під час руху стає справжньою точкою
        gesture.hit =
          latest.current.onDrag(gesture.hit, at, {
            x: at.x - gesture.last.x,
            z: at.z - gesture.last.z,
          }) || gesture.hit
        gesture.last = at
      } else {
        const { k, x, z } = gesture.view
        latest.current.setView({ k, x: x - dx / k, z: z - dy / k })
      }
    }

    const up = (e) => {
      const known = pointers.delete(e.pointerId)
      if (!gesture || !known) return
      const done = gesture
      if (done.kind === 'pinch') {
        // Другий палець ще на екрані: чекаємо, доки піднімуть і його
        if (pointers.size === 0) gesture = null
        return
      }
      gesture = null
      if (!done.moved && e.type === 'pointerup') latest.current.onClick(done.hit, done.last, e)
    }

    const wheel = (e) => {
      e.preventDefault()
      const p = local(e)
      // Щипок на тачпаді приходить дрібними кроками з ctrlKey
      const speed = (e.ctrlKey ? 0.01 : 0.0016) * (e.deltaMode === 1 ? 18 : 1)
      const delta = Math.max(-240, Math.min(240, e.deltaY))
      latest.current.setView(
        zoomAt(latest.current.view, latest.current.size, Math.exp(-delta * speed), p.x, p.y),
      )
    }
    const leave = () => latest.current.onHover(null, null)

    svg.addEventListener('pointerdown', down)
    svg.addEventListener('pointerleave', leave)
    // React вішає wheel пасивно, а вікно не має гортатись разом із мапою
    svg.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      svg.removeEventListener('pointerdown', down)
      svg.removeEventListener('pointerleave', leave)
      svg.removeEventListener('wheel', wheel)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [svg])
}
