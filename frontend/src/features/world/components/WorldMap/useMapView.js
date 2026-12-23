import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { interpolateView } from './mapModel'

const FLIGHT_MS = 520
const easeOut = (t) => 1 - (1 - t) ** 3

const still = () =>
  document.hidden ||
  (typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches)

/** Розмір полотна й вигляд мапи. null — вигляд ще не посунули, мапа вписує все сама. */
export function useMapView() {
  const [canvas, setCanvas] = useState(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setViewState] = useState(null)
  const frame = useRef(0)

  useLayoutEffect(() => {
    if (!canvas) return undefined
    const measure = () => setSize({ w: canvas.clientWidth, h: canvas.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [canvas])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const setView = useCallback((next) => {
    cancelAnimationFrame(frame.current)
    setViewState(next)
  }, [])

  const flyTo = useCallback((from, to) => {
    cancelAnimationFrame(frame.current)
    if (still()) {
      setViewState(to)
      return
    }
    let start
    const step = (now) => {
      start ??= now
      const t = Math.min(1, (now - start) / FLIGHT_MS)
      setViewState(t === 1 ? to : interpolateView(from, to, easeOut(t)))
      if (t < 1) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }, [])

  return { setCanvas, canvas, size, view, setView, flyTo }
}
