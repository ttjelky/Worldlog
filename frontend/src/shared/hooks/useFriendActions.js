import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../api'
import { queryKeys } from '../api/queryKeys'
import { useFeedback } from '../feedback/feedbackContext'

function useFriendMutation(mutationFn, success, failure) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.friends() })
      qc.invalidateQueries({ queryKey: queryKeys.userSearch() })
      notify(success)
    },
    onError: (err) => notify(err.response?.data?.detail || failure),
  })
}

/** Усі дії дружби для списків гравців. */
export function useFriendActions() {
  const send = useFriendMutation(
    (userId) => api.post('/friends/send/', { user_id: userId }),
    'Запит надіслано',
    'Не вдалося надіслати запит',
  )
  const cancel = useFriendMutation(
    (id) => api.post(`/friends/${id}/cancel/`),
    'Запит скасовано',
    'Не вдалося скасувати запит',
  )
  const accept = useFriendMutation(
    (id) => api.post(`/friends/${id}/accept/`),
    'Запит прийнято',
    'Не вдалося прийняти запит',
  )
  const reject = useFriendMutation(
    (id) => api.post(`/friends/${id}/reject/`),
    'Запит відхилено',
    'Не вдалося відхилити запит',
  )
  const remove = useFriendMutation(
    (id) => api.delete(`/friends/${id}/`),
    'Користувача видалено з друзів',
    'Не вдалося видалити з друзів',
  )
  const busy = [send, cancel, accept, reject, remove].some((m) => m.isPending)
  return { send, cancel, accept, reject, remove, busy }
}
