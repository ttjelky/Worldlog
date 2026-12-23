import { useEffect, useState } from 'react'

/**
 * Дає елементу догорнутися перед зникненням: після закриття він ще мить лишається
 * на екрані з ознакою closing, на яку стилі вішають анімацію виходу.
 */
export function useExit(open, ms = 160) {
  const [mounted, setMounted] = useState(open)

  useEffect(() => {
    if (open) {
      setMounted(true)
      return undefined
    }
    const timer = setTimeout(() => setMounted(false), ms)
    return () => clearTimeout(timer)
  }, [open, ms])

  return { mounted: open || mounted, closing: !open && mounted }
}
