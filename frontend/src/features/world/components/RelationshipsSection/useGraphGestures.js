import { useEffect, useRef } from 'react'
import { zoomAt } from './graphModel'

const CLICK_SLOP = 4

const nodeIdOf = (target) => target.closest?.('[data-node]')?.getAttribute('data-node') ?? null

/**
 * Миша й дотик на полотні: клік вибирає, перетягування рухає вузол або весь граф,
 * два пальці чи Ctrl/Cmd + колесо масштабують. Звичайне колесо гортає сторінку.
 */
export function useGraphGestures({
  svgRef,
  view,
  positions,
  ready,
  setView,
  onSelect,
  onMove,
  onMoveEnd,
}) {
  const pointers = useRef(new Map())
  const gesture = useRef(null)
  const latest = useRef(null)
  useEffect(() => {
    latest.current = { view, setView, onSelect, onMove, onMoveEnd }
  })

  useEffect(() => {
    const move = (e) => {
      const g = gesture.current
      if (!g) return
      if (pointers.current.has(e.pointerId)) {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      }
      if (g.kind === 'pinch') {
        const [a, b] = [...pointers.current.values()]
        if (!a || !b) return
        const spread = Math.hypot(a.x - b.x, a.y - b.y)
        const mx = (a.x + b.x) / 2 - g.left
        const my = (a.y + b.y) / 2 - g.top
        const next = zoomAt(g.view, spread / g.spread, g.mx, g.my)
        latest.current.setView({ ...next, tx: next.tx + mx - g.mx, ty: next.ty + my - g.my })
        return
      }
      const dx = e.clientX - g.x
      const dy = e.clientY - g.y
      if (!g.moved && Math.hypot(dx, dy) < CLICK_SLOP) return
      g.moved = true
      if (g.kind === 'node') {
        g.last = { x: g.from.x + dx / g.view.k, y: g.from.y + dy / g.view.k }
        latest.current.onMove(g.id, g.last)
      } else {
        latest.current.setView({ k: g.view.k, tx: g.view.tx + dx, ty: g.view.ty + dy })
      }
    }
    const end = (e) => {
      const g = gesture.current
      pointers.current.delete(e.pointerId)
      if (!g) return
      gesture.current = null
      if (g.kind === 'pinch') return
      if (g.moved) {
        if (g.kind === 'node') latest.current.onMoveEnd(g.id, g.last)
      } else if (e.type === 'pointerup') {
        latest.current.onSelect(g.kind === 'node' ? g.id : null)
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [])

  // React вішає wheel пасивно, а нам треба зупинити масштабування самої сторінки
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !ready) return undefined
    const wheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const rect = svg.getBoundingClientRect()
      const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.004))
      latest.current.setView(
        zoomAt(latest.current.view, factor, e.clientX - rect.left, e.clientY - rect.top),
      )
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => svg.removeEventListener('wheel', wheel)
  }, [svgRef, ready])

  return (e) => {
    if (e.button) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const { left, top } = svgRef.current.getBoundingClientRect()
      gesture.current = {
        kind: 'pinch',
        view,
        left,
        top,
        spread: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mx: (a.x + b.x) / 2 - left,
        my: (a.y + b.y) / 2 - top,
      }
      return
    }
    const key = nodeIdOf(e.target)
    const id = key === null ? null : [...positions.keys()].find((nodeId) => String(nodeId) === key)
    gesture.current = {
      kind: id === null || id === undefined ? 'pan' : 'node',
      id,
      from: positions.get(id),
      view,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    }
  }
}
