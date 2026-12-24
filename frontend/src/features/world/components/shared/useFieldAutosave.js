import { useEffect, useRef } from 'react'

const PAUSE_MS = 500

const changedKeys = (next, saved) =>
  Object.keys(next).filter((key) => JSON.stringify(next[key]) !== JSON.stringify(saved[key]))

/**
 * Зберігає поля форми без кнопки «Зберегти»: після паузи й коли форма зникає.
 * Надсилає лише змінене, щоб не перекрити назву й текст, які правлять поруч.
 *
 * - payload — тіло запиту з усіх полів; null, поки у формі помилка
 * - onPatch — (patch) => Promise
 */
export function useFieldAutosave(payload, onPatch) {
  const saved = useRef(payload)
  const latest = useRef({ payload, onPatch })
  useEffect(() => {
    latest.current = { payload, onPatch }
  })

  const flush = useRef(() => {
    const { payload: next, onPatch: send } = latest.current
    if (!next) return
    const before = saved.current
    const keys = changedKeys(next, before)
    if (!keys.length) return
    saved.current = next
    const pick = (from) => Object.fromEntries(keys.map((key) => [key, from[key]]))
    // Не збереглося: ці поля підуть ще раз із наступною зміною
    Promise.resolve(send(pick(next))).catch(() => {
      saved.current = { ...saved.current, ...pick(before) }
    })
  }).current

  const signature = JSON.stringify(payload)
  useEffect(() => {
    const timer = setTimeout(flush, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [signature, flush])

  useEffect(() => flush, [flush])
}
