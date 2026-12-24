import { useCallback } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'

/**
 * Зберігає правки, зроблені прямо у відкритому записі: (id, patch) => Promise.
 * Список оновлюється одразу, запити йдуть по черзі, а перечитуємо дані лише
 * після останнього, щоб стара відповідь не перекрила новий текст.
 *
 * - request — (id, patch) => Promise із запитом
 * - listKey — ключ списку, де лежить запис; alsoKeys — що ще перечитати
 */
export function useInlineSave({ request, listKey, alsoKeys = [] }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const mutationKey = ['inline-save', ...listKey]
  const { mutateAsync } = useMutation({
    mutationKey,
    scope: { id: mutationKey.join('/') },
    mutationFn: ({ id, patch }) => request(id, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: listKey })
      qc.setQueryData(listKey, (old) =>
        old?.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      )
    },
    onError: (err) => {
      const data = err?.response?.data
      const [first] = Object.values(data && typeof data === 'object' ? data : {}).flat()
      notify(typeof first === 'string' ? first : 'Не вдалося зберегти зміни')
    },
    onSettled: () => {
      if (qc.isMutating({ mutationKey }) > 1) return
      ;[listKey, ...alsoKeys].forEach((queryKey) => qc.invalidateQueries({ queryKey }))
    },
  })
  return useCallback((id, patch) => mutateAsync({ id, patch }), [mutateAsync])
}
