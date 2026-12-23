import { useEffect, useRef, useState } from 'react'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { MAX_LOCATION_PHOTOS } from './locationMeta'

// Фото, вибрані в редакторі, але ще не завантажені на сервер.
export function usePendingPhotos() {
  const { notify } = useFeedback()
  const [pendingPhotos, setPendingPhotos] = useState([])
  const photoSeqRef = useRef(0)
  const pendingPhotosRef = useRef(pendingPhotos)
  pendingPhotosRef.current = pendingPhotos

  useEffect(
    () => () => {
      pendingPhotosRef.current.forEach((p) => URL.revokeObjectURL(p.url))
    },
    [],
  )

  const addPendingPhotos = (fileList, existingCount = 0) => {
    const incoming = Array.from(fileList || [])
    if (!incoming.length) return
    const remaining = Math.max(
      0,
      MAX_LOCATION_PHOTOS - existingCount - pendingPhotosRef.current.length,
    )
    if (remaining === 0) {
      notify(`Максимум ${MAX_LOCATION_PHOTOS} фото на локацію`)
      return
    }
    const accepted = []
    for (const file of incoming) {
      if (accepted.length >= remaining) {
        notify(`Додано лише ${remaining} фото (ліміт ${MAX_LOCATION_PHOTOS})`)
        break
      }
      if (!file.type.startsWith('image/')) {
        notify('Потрібен файл зображення')
        continue
      }
      if (file.size > 5 * 1024 * 1024) {
        notify('Файл занадто великий (макс. 5 МБ)')
        continue
      }
      photoSeqRef.current += 1
      accepted.push({
        id: `photo-${photoSeqRef.current}`,
        file,
        url: URL.createObjectURL(file),
      })
    }
    if (accepted.length > 0) {
      setPendingPhotos((prev) => [...prev, ...accepted])
    }
  }

  const removePendingPhoto = (index) => {
    setPendingPhotos((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((_, i) => i !== index)
    })
  }

  // Прибирає всі нові фото й віддає функцію, що поверне їх
  const clearPendingPhotos = () => {
    const files = pendingPhotos.map((p) => p.file)
    pendingPhotos.forEach((p) => URL.revokeObjectURL(p.url))
    setPendingPhotos([])
    return () => addPendingPhotos(files)
  }

  return { pendingPhotos, addPendingPhotos, removePendingPhoto, clearPendingPhotos }
}
