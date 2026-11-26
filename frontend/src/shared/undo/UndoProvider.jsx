import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../api'
import { queryKeys } from '../api/queryKeys'
import { plural } from '../utils/plural'
import { useFeedback } from '../feedback/FeedbackProvider'
import UndoSnackbar from './UndoSnackbar'
import { UNDO_DELAY_MS } from './constants'

const UndoContext = createContext(null)

export function useUndo() {
  return useContext(UndoContext)
}

// Текст тоста по всій черзі очікування:
// один елемент — детальне повідомлення, декілька — «x2 локації, x1 гравець видалено»
function buildToastText(entries) {
  if (entries.length === 0) return ''
  if (entries.length === 1) return entries[0].message
  const groups = new Map()
  entries.forEach((e) => {
    const nouns =
      Array.isArray(e.nouns) && e.nouns.length === 3
        ? e.nouns
        : ['елемент', 'елементи', 'елементів']
    const key = nouns.join('\u0000')
    const group = groups.get(key) || { count: 0, nouns }
    group.count += 1
    groups.set(key, group)
  })
  const parts = [...groups.values()].map((g) => `x${g.count} ${plural(g.count, g.nouns)}`)
  return `${parts.join(', ')} видалено`
}

/**
 * Глобальний менеджер «видалення зі скасуванням».
 *
 * Живить НАД секціями й модалками (AppLayout), тому тост і таймер
 * переживають закриття розширеного вікна та навігацію між сторінками.
 *
 * deleteItem — прибирає елемент із кешу списку миттєво, а DELETE на
 * бекенд летить лише після UNDO_DELAY_MS; undo повертає дані з сервера.
 * deleteWorld — те саме для світа: undo повертає на його сторінку.
 */
export default function UndoProvider({ children }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { notify } = useFeedback()
  const [toast, setToast] = useState({ open: false, text: '', seq: 0 })
  const entriesRef = useRef([]) // { kind: 'item' | 'world', id, url, queryKeys }
  const timerRef = useRef(null)

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  // При логауті скасовуємо таймер, щоб не стріляти DELETE без сесії.
  useEffect(() => {
    const cancelOnLogout = () => {
      clearTimer()
      entriesRef.current = []
      setToast((t) => ({ ...t, open: false }))
    }
    window.addEventListener('worldlog:force-logout', cancelOnLogout)
    return () => {
      window.removeEventListener('worldlog:force-logout', cancelOnLogout)
      clearTimer()
    }
  }, [clearTimer])

  const showToast = useCallback((entries) => {
    setToast((t) => ({ open: true, text: buildToastText(entries), seq: t.seq + 1 }))
  }, [])

  // Інвалідовуємо всі ключі записів без дублів
  const invalidateEntries = useCallback(
    (entries) => {
      const seen = new Set()
      entries.forEach((entry) =>
        entry.queryKeys.forEach((key) => {
          const serialized = JSON.stringify(key)
          if (!seen.has(serialized)) {
            seen.add(serialized)
            qc.invalidateQueries({ queryKey: key })
          }
        }),
      )
    },
    [qc],
  )

  // Підтвердити всі відкладені видалення (таймаут / клік повз / Escape)
  const confirm = useCallback(async () => {
    clearTimer()
    const entries = entriesRef.current
    entriesRef.current = []
    setToast((t) => ({ ...t, open: false }))
    if (entries.length === 0) return
    const results = await Promise.allSettled(entries.map((e) => api.delete(e.url)))
    invalidateEntries(entries)
    if (results.some((r) => r.status === 'rejected')) {
      notify('Не вдалося видалити — зміни скасовано')
    }
  }, [clearTimer, invalidateEntries, notify])

  // Скасувати: нічого не видаляли — просто повертаємо дані з сервера,
  // а видалений світ знову відкриваємо на екрані
  const undo = useCallback(() => {
    clearTimer()
    const entries = entriesRef.current
    entriesRef.current = []
    setToast((t) => ({ ...t, open: false }))
    invalidateEntries(entries)
    const worldEntry = entries.find((e) => e.kind === 'world')
    if (worldEntry) {
      navigate(`/app/worlds/${worldEntry.id}`)
    }
  }, [clearTimer, invalidateEntries, navigate])

  const deleteItem = useCallback(
    ({ id, url, queryKeys, message, nouns }) => {
      const mainKey = queryKeys[0]
      // cancelQueries не дає in-flight відповіді повернути елемент назад
      qc.cancelQueries({ queryKey: mainKey })
      qc.setQueryData(mainKey, (old) => (old ?? []).filter((x) => x.id !== id))
      entriesRef.current.push({ kind: 'item', id, url, queryKeys, message, nouns })
      showToast(entriesRef.current)
      clearTimer()
      timerRef.current = setTimeout(confirm, UNDO_DELAY_MS)
    },
    [clearTimer, confirm, qc, showToast],
  )

  const deleteWorld = useCallback(
    ({ id, name }) => {
      qc.cancelQueries({ queryKey: queryKeys.worlds() })
      qc.setQueryData(queryKeys.worlds(), (old) =>
        (old ?? []).filter((w) => String(w.id) !== String(id)),
      )
      entriesRef.current.push({
        kind: 'world',
        id: String(id),
        url: `/worlds/${id}/`,
        queryKeys: [queryKeys.worlds(), queryKeys.world(id)],
        message: `Світ «${name || 'Світ'}» видалено`,
        nouns: ['світ', 'світи', 'світів'],
      })
      showToast(entriesRef.current)
      clearTimer()
      timerRef.current = setTimeout(confirm, UNDO_DELAY_MS)
    },
    [clearTimer, confirm, qc, showToast],
  )

  const value = useMemo(() => ({ deleteItem, deleteWorld }), [deleteItem, deleteWorld])

  return (
    <UndoContext.Provider value={value}>
      {children}
      <UndoSnackbar
        open={toast.open}
        message={toast.text}
        seq={toast.seq}
        onUndo={undo}
        onExpire={confirm}
      />
    </UndoContext.Provider>
  )
}
