import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { cacheCreated } from '../shared/cacheCreated'

export function useHistoryMutations(worldId) {
  const qc = useQueryClient()
  const { notify } = useFeedback()

  const mutation = useMutation({
    mutationFn: (payload) => api.post(`/worlds/${worldId}/history/`, payload),
    onSuccess: ({ data }) => {
      cacheCreated(qc, queryKeys.history(worldId), data)
      qc.invalidateQueries({ queryKey: queryKeys.history(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.epochs(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: () => notify('Не вдалося зберегти подію'),
  })
  const imageMutation = useMutation({
    mutationFn: ({ id, file }) => {
      const data = new FormData()
      data.append('image', file)
      return api.patch(`/worlds/${worldId}/history/${id}/`, data)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.history(worldId) }),
    onError: () => notify('Не вдалося завантажити фото'),
  })
  const deleteImageMutation = useMutation({
    mutationFn: (id) => api.patch(`/worlds/${worldId}/history/${id}/`, { image: null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.history(worldId) }),
    onError: () => notify('Не вдалося видалити фото'),
  })
  const epochMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/epochs/${id}/`, payload)
        : api.post(`/worlds/${worldId}/epochs/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.epochs(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.history(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: () => notify('Не вдалося зберегти розділ'),
  })
  const epochCloseMutation = useMutation({
    mutationFn: ({ id, name }) => api.post(`/worlds/${worldId}/epochs/${id}/close/`, { name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.epochs(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: () => notify('Не вдалося завершити розділ'),
  })

  return { mutation, imageMutation, deleteImageMutation, epochMutation, epochCloseMutation }
}
