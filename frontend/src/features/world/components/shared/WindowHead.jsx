import { useLayoutEffect, useRef } from 'react'
import { useExpandableCard } from './expandableCardContext'

/**
 * Шапка розділу: назва, дії, пошук. У вікні вона плаває над вмістом, тому
 * передає картці свою висоту (--head-h), щоб перший рядок не ховався під нею.
 */
export default function WindowHead({ children }) {
  const { modal } = useExpandableCard()
  const ref = useRef(null)

  useLayoutEffect(() => {
    const head = ref.current
    if (!modal || !head) return undefined
    const sync = () => head.parentElement?.style.setProperty('--head-h', `${head.offsetHeight}px`)
    sync()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(sync)
    observer.observe(head)
    return () => observer.disconnect()
  }, [modal])

  if (!modal) return children
  return (
    <div ref={ref} className="wl-window-head">
      {children}
    </div>
  )
}
