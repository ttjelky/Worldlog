import { useEffect, useRef, useState } from 'react'

export function useCarousel(pageCount, enabled, intervalMs = 10000) {
  const [posState, setPos] = useState(1)
  const [instant, setInstant] = useState(false)
  const [paused, setPaused] = useState(false)
  const snapTimer = useRef(null)
  const pendingTarget = useRef(null)

  const pos = posState > pageCount + 1 ? pageCount : posState
  const realPage = ((pos - 1) % pageCount + pageCount) % pageCount

  const cloneCounterpart = (p) => {
    if (p === 0) return pageCount
    if (p === pageCount + 1) return 1
    return null
  }
  const toRealPos = (p) => ((p - 1) % pageCount + pageCount) % pageCount + 1

  const cancelSnap = () => {
    if (snapTimer.current) {
      clearTimeout(snapTimer.current)
      snapTimer.current = null
    }
  }

  const step = (d) => {
    cancelSnap()
    const c = cloneCounterpart(pos)
    if (c !== null) {
      setInstant(true)
      setPos(toRealPos(c + d))
      return
    }
    if (instant) {
      pendingTarget.current = pos + d
      return
    }
    setPos(pos + d)
  }

  const jump = (i) => {
    cancelSnap()
    if (cloneCounterpart(pos) !== null) {
      setInstant(true)
      setPos(i + 1)
      return
    }
    if (i + 1 === pos && !instant) return
    if (instant) {
      pendingTarget.current = i + 1
      return
    }
    setPos(i + 1)
  }

  useEffect(
    () => () => {
      if (snapTimer.current) clearTimeout(snapTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (pos !== 0 && pos !== pageCount + 1) return undefined
    snapTimer.current = setTimeout(() => {
      snapTimer.current = null
      setInstant(true)
      setPos(cloneCounterpart(pos))
    }, 300)
    return () => {
      if (snapTimer.current) clearTimeout(snapTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, pageCount])

  useEffect(() => {
    if (!instant) return undefined
    const id = requestAnimationFrame(() => setInstant(false))
    return () => cancelAnimationFrame(id)
  }, [instant])

  useEffect(() => {
    if (instant || pendingTarget.current === null) return
    const t = pendingTarget.current
    pendingTarget.current = null
    setPos(t)
  }, [instant, pos])

  useEffect(() => {
    if (!enabled || paused) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const t = setInterval(() => {
      if (document.hidden) return
      step(1)
    }, intervalMs)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, paused, pos, pageCount, intervalMs])

  return { pos, realPage, instant, setPaused, step, jump }
}
