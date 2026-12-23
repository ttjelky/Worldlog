import { useState } from 'react'

/**
 * Стан форми редактора. clear(patch) готує дію «прибрати поле»: вона повертає
 * значення до порожніх і віддає функцію, що відновить їх, якщо поле додадуть знову.
 */
export function useFormState(initial) {
  const [form, setForm] = useState(initial)
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))
  const clear = (patch) => () => {
    const saved = Object.fromEntries(Object.keys(patch).map((key) => [key, form[key]]))
    setForm((f) => ({ ...f, ...patch }))
    return () => setForm((f) => ({ ...f, ...saved }))
  }
  return { form, setForm, set, clear }
}
