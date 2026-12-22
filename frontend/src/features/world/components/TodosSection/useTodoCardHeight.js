import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Висота картки: фіксується, поки відкрито композер, і плавно анімується
// при додаванні чи видаленні задач.
export function useTodoCardHeight({ isModal, isLoading, itemCount, composerExpanded }) {
  const [lockedCardHeight, setLockedCardHeight] = useState(null)
  const cardRef = useRef(null)
  const prevCardHeightRef = useRef(null)
  const heightAnimRef = useRef(null)
  const unlockHeightTimer = useRef(null)

  // Знімаємо фіксацію висоти картки після завершення анімації згортання композера
  useEffect(() => {
    if (unlockHeightTimer.current) {
      clearTimeout(unlockHeightTimer.current)
      unlockHeightTimer.current = null
    }
    if (isModal) {
      setLockedCardHeight(null)
      return undefined
    }
    if (!composerExpanded && lockedCardHeight !== null) {
      unlockHeightTimer.current = setTimeout(() => {
        unlockHeightTimer.current = null
        setLockedCardHeight(null)
      }, 260)
    }
    return () => {
      if (unlockHeightTimer.current) {
        clearTimeout(unlockHeightTimer.current)
        unlockHeightTimer.current = null
      }
    }
  }, [composerExpanded, lockedCardHeight, isModal])

  const lockCardHeight = () => {
    if (unlockHeightTimer.current) {
      clearTimeout(unlockHeightTimer.current)
      unlockHeightTimer.current = null
    }
    if (!isModal && !composerExpanded && lockedCardHeight === null && cardRef.current) {
      const h = cardRef.current.getBoundingClientRect().height
      if (h > 0) {
        prevCardHeightRef.current = h
        setLockedCardHeight(h)
      }
    }
  }

  // Плавна зміна висоти картки при додаванні або видаленні задачі
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el || isModal || isLoading) return
    if (lockedCardHeight !== null) return

    heightAnimRef.current?.cancel()
    heightAnimRef.current = null

    const nextHeight = el.getBoundingClientRect().height
    const prevHeight = prevCardHeightRef.current
    prevCardHeightRef.current = nextHeight

    if (
      prevHeight == null ||
      prevHeight <= 0 ||
      nextHeight <= 0 ||
      Math.abs(nextHeight - prevHeight) < 2 ||
      typeof el.animate !== 'function'
    ) {
      return
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    const anim = el.animate(
      [
        { height: `${prevHeight}px`, maxHeight: `${prevHeight}px` },
        { height: `${nextHeight}px`, maxHeight: `${nextHeight}px` },
      ],
      { duration: 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    )
    heightAnimRef.current = anim
    anim.onfinish = () => {
      if (heightAnimRef.current === anim) heightAnimRef.current = null
    }
  }, [itemCount, lockedCardHeight, isModal, isLoading])

  return { cardRef, lockedCardHeight, lockCardHeight }
}
