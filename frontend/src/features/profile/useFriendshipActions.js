import { useMemo } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { useFeedback } from '../../shared/feedback/feedbackContext'

// Дії дружби на сторінці профілю.
export function useFriendshipActions({ username, profileId, friendship, onEdit }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()

  const sendRequest = useMutation({
    mutationFn: (userId) => api.post('/friends/send/', { user_id: userId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.userProfile(username) })
      qc.invalidateQueries({ queryKey: queryKeys.friends() })
      notify('Запит надіслано')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося надіслати запит')
    },
  })

  const acceptRequest = useMutation({
    mutationFn: (friendshipId) => api.post(`/friends/${friendshipId}/accept/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.userProfile(username) })
      qc.invalidateQueries({ queryKey: queryKeys.friends() })
      notify('Запит прийнято')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося прийняти запит')
    },
  })

  const rejectRequest = useMutation({
    mutationFn: (friendshipId) => api.post(`/friends/${friendshipId}/reject/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.userProfile(username) })
      qc.invalidateQueries({ queryKey: queryKeys.friends() })
      notify('Запит відхилено')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося відхилити запит')
    },
  })

  const cancelRequest = useMutation({
    mutationFn: (friendshipId) => api.post(`/friends/${friendshipId}/cancel/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.userProfile(username) })
      qc.invalidateQueries({ queryKey: queryKeys.friends() })
      notify('Запит скасовано')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося скасувати запит')
    },
  })

  const removeFriend = useMutation({
    mutationFn: (friendshipId) => api.delete(`/friends/${friendshipId}/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.userProfile(username) })
      qc.invalidateQueries({ queryKey: queryKeys.friends() })
      notify('Користувача видалено з друзів')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося видалити з друзів')
    },
  })

  return useMemo(
    () => ({
      onSend: () => profileId && sendRequest.mutate(profileId),
      onAccept: () => friendship?.id && acceptRequest.mutate(friendship.id),
      onReject: () => friendship?.id && rejectRequest.mutate(friendship.id),
      onCancel: () => friendship?.id && cancelRequest.mutate(friendship.id),
      onRemove: () => friendship?.id && removeFriend.mutate(friendship.id),
      onEdit,
      pending: sendRequest.isPending
        ? 'send'
        : acceptRequest.isPending
          ? 'accept'
          : rejectRequest.isPending
            ? 'reject'
            : cancelRequest.isPending
              ? 'cancel'
              : removeFriend.isPending
                ? 'remove'
                : null,
    }),
    [
      profileId,
      friendship,
      sendRequest,
      acceptRequest,
      rejectRequest,
      cancelRequest,
      removeFriend,
      onEdit,
    ],
  )
}
