import { useCallback, useEffect, useRef, useState } from 'react'

const PAUSE_MS = 700

/**
 * Чернетка одного поля, що зберігається сама: після паузи в наборі, на blur і
 * коли поле зникає (інший запис, закрите вікно).
 *
 * - value    — збережене значення
 * - onSave   — (text) => Promise
 * - required — порожнє не зберігаємо, а на blur повертаємо попереднє
 */
export function useAutosave({ value, onSave, required = false }) {
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  const [pending, setPending] = useState(0)
  const draftRef = useRef(value)
  // Останнє, що збережено або вже надіслано
  const savedRef = useRef(value)
  // Останнє значення, яке прийшло ззовні й уже враховане
  const seenRef = useRef(value)
  const timer = useRef(null)
  const onSaveRef = useRef(onSave)
  useEffect(() => {
    onSaveRef.current = onSave
  })

  const write = (next) => {
    draftRef.current = next
    setDraft(next)
  }

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const next = draftRef.current
    if (next === savedRef.current || (required && !next.trim())) return
    const previous = savedRef.current
    savedRef.current = next
    setPending((n) => n + 1)
    Promise.resolve(onSaveRef.current(next))
      // Не збереглося: текст лишається й піде з наступною спробою
      .catch(() => {
        if (savedRef.current === next) savedRef.current = previous
      })
      .finally(() => setPending((n) => n - 1))
  }, [required])

  const change = (next) => {
    write(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, PAUSE_MS)
  }

  const blur = () => {
    setFocused(false)
    if (required && !draftRef.current.trim()) {
      clearTimeout(timer.current)
      write(savedRef.current)
    } else flush()
  }

  // Зміни ззовні беремо, лише коли тут нічого не пишуть і все збережено
  useEffect(() => {
    if (focused || pending > 0 || value === seenRef.current) return
    if (draftRef.current !== savedRef.current) return
    seenRef.current = value
    savedRef.current = value
    write(value)
  }, [value, focused, pending])

  useEffect(() => flush, [flush])

  return { draft, focused, change, focus: () => setFocused(true), blur }
}
