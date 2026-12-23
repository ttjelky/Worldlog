import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../api'
import { queryKeys } from '../api/queryKeys'
import { useFeedback } from '../feedback/feedbackContext'

/** Запити на доступ до чужих публічних світів. */
export function useWorldAccess({ enabled = true } = {}) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const { data: requests = [] } = useQuery({
    queryKey: queryKeys.myAccessRequests(),
    queryFn: () => api.get('/world-access-requests/mine/').then((r) => r.data),
    enabled,
    staleTime: 30000,
  })
  const sentIds = useMemo(() => new Set(requests.map((r) => r.world)), [requests])

  const request = useMutation({
    mutationFn: (worldId) => api.post(`/worlds/${worldId}/access-requests/`),
    onSuccess: () => notify('Запит на доступ надіслано'),
    onError: (err) => notify(err.response?.data?.detail || 'Не вдалося надіслати запит'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.myAccessRequests() }),
  })

  return { sentIds, request }
}
