import { useCallback, useEffect, useRef, useState } from 'react'

const SETTLE_MS = 650

/**
 * Щойно виконана задача ще мить стоїть на місці закресленою, щоб було видно,
 * що саме відмітили, і лише потім їде до виконаних.
 */
export function useSettling() {
  const [ids, setIds] = useState(() => new Set())
  const timers = useRef(new Map())

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const release = useCallback((id) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setIds((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  // Викликати разом із перемиканням: done — чи стає задача виконаною
  const settle = useCallback(
    (id, done) => {
      if (!done) {
        release(id)
        return
      }
      clearTimeout(timers.current.get(id))
      setIds((prev) => new Set(prev).add(id))
      timers.current.set(
        id,
        setTimeout(() => release(id), SETTLE_MS),
      )
    },
    [release],
  )

  // Чи показувати задачу серед виконаних
  const isDone = (todo) => todo.is_done && !ids.has(todo.id)

  return { isDone, settle }
}
