import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useLocations } from '../shared/locationData'

const firstError = (err, fallback) => {
  const data = err?.response?.data
  if (!data || typeof data !== 'object') return fallback
  const first = Object.values(data)[0]
  return (Array.isArray(first) ? first[0] : first) || fallback
}

/** Усе, що лежить на мапі світу, і зміни намальованого. */
export function useMapData(worldId) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const undo = useUndo()

  const list = (key, path) => ({
    queryKey: key,
    queryFn: () => api.get(`/worlds/${worldId}/${path}/`).then((r) => r.data),
  })
  const { data: locations = [], isLoading } = useLocations(worldId)
  const { data: players = [] } = useQuery(list(queryKeys.players(worldId), 'players'))
  const { data: history = [] } = useQuery(list(queryKeys.history(worldId), 'history'))
  const { data: shapes = [] } = useQuery(list(queryKeys.mapShapes(worldId), 'map-shapes'))
  const { data: images = [] } = useQuery(list(queryKeys.mapImages(worldId), 'map-images'))

  const events = useMemo(
    () =>
      history
        .filter((e) => e.coordinates)
        .map((e) => ({
          ...e,
          x: e.coordinates.x,
          z: e.coordinates.z,
          dimension: e.dimension || 'overworld',
        })),
    [history],
  )
  const residents = useMemo(() => {
    const map = new Map()
    players.forEach((p) => {
      if (!p.home_location) return
      map.set(p.home_location, [...(map.get(p.home_location) || []), p])
    })
    return map
  }, [players])

  const saveShape = useMutation({
    mutationFn: ({ id, ...payload }) =>
      (id
        ? api.patch(`/worlds/${worldId}/map-shapes/${id}/`, payload)
        : api.post(`/worlds/${worldId}/map-shapes/`, payload)
      ).then((r) => r.data),
    // Чекаємо на список, щоб щойно збережене не зникло на мить
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.mapShapes(worldId) }),
    onError: (err) => notify(firstError(err, 'Не вдалося зберегти')),
  })
  const deleteShape = (shape) =>
    undo.deleteItem({
      id: shape.id,
      url: `/worlds/${worldId}/map-shapes/${shape.id}/`,
      queryKeys: [queryKeys.mapShapes(worldId)],
      message: `«${shape.name}» видалено`,
      nouns: ['обʼєкт мапи', 'обʼєкти мапи', 'обʼєктів мапи'],
    })

  const saveImage = useMutation({
    mutationFn: ({ id, file, ...fields }) => {
      if (!file) return api.patch(`/worlds/${worldId}/map-images/${id}/`, fields)
      const body = { ...fields, image: file }
      const config = { headers: { 'Content-Type': 'multipart/form-data' } }
      return id
        ? api.patch(`/worlds/${worldId}/map-images/${id}/`, body, config)
        : api.post(`/worlds/${worldId}/map-images/`, body, config)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.mapImages(worldId) }),
    onError: (err) => notify(firstError(err, 'Не вдалося зберегти картинку')),
  })
  const deleteImage = (image) =>
    undo.deleteItem({
      id: image.id,
      url: `/worlds/${worldId}/map-images/${image.id}/`,
      queryKeys: [queryKeys.mapImages(worldId)],
      message: 'Картинку мапи видалено',
      nouns: ['картинка', 'картинки', 'картинок'],
    })

  return {
    isLoading,
    locations,
    events,
    residents,
    shapes,
    images,
    saveShape,
    deleteShape,
    saveImage,
    deleteImage,
  }
}
