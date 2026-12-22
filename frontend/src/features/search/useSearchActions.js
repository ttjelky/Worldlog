import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { useFeedback } from '../../shared/feedback/feedbackContext'

// Запити на доступ до світів і дії дружби зі сторінки пошуку.
export function useSearchActions() {
  const qc = useQueryClient()
  const { notify } = useFeedback()

  const refreshFriends = () => {
    qc.invalidateQueries({ queryKey: queryKeys.friends() })
    qc.invalidateQueries({ queryKey: queryKeys.userSearch() })
  }

  const requestAccess = useMutation({
    mutationFn: (worldId) => api.post(`/worlds/${worldId}/access-requests/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.myAccessRequests() })
      notify('Запит на доступ надіслано')
    },
    onError: (err) => {
      qc.invalidateQueries({ queryKey: queryKeys.myAccessRequests() })
      notify(err.response?.data?.detail || 'Не вдалося надіслати запит')
    },
  })

  const sendRequest = useMutation({
    mutationFn: (userId) => api.post('/friends/send/', { user_id: userId }),
    onSuccess: () => {
      refreshFriends()
      notify('Запит надіслано')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося надіслати запит')
    },
  })

  const cancelRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/cancel/`),
    onSuccess: () => {
      refreshFriends()
      notify('Запит скасовано')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося скасувати запит')
    },
  })

  const acceptRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/accept/`),
    onSuccess: () => {
      refreshFriends()
      notify('Запит прийнято')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося прийняти запит')
    },
  })

  const rejectRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/reject/`),
    onSuccess: () => {
      refreshFriends()
      notify('Запит відхилено')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося відхилити запит')
    },
  })

  const friendBusy =
    sendRequest.isPending ||
    cancelRequest.isPending ||
    acceptRequest.isPending ||
    rejectRequest.isPending

  return { requestAccess, sendRequest, cancelRequest, acceptRequest, rejectRequest, friendBusy }
}
