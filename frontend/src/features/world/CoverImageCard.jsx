import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { IconButton, LinearProgress } from '@mui/material'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { useFeedback } from '../../shared/feedback/FeedbackProvider'
import sharedStyles from './components/shared/section.module.css'
import styles from './WorldDetail.module.css'

export default function CoverImageCard({ world, worldId, accent, userRole }) {
  const qc = useQueryClient()
  const inputRef = useRef(null)
  const { notify } = useFeedback()

  const uploadCover = useMutation({
    mutationFn: (file) => {
      const data = new FormData()
      data.append('cover_image', file)
      return api.patch(`/worlds/${worldId}/`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.world(worldId) }),
    onError: () => notify('Не вдалося завантажити обкладинку'),
  })

  const deleteCover = useMutation({
    mutationFn: () => api.patch(`/worlds/${worldId}/`, { cover_image: null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.world(worldId) }),
    onError: () => notify('Не вдалося видалити обкладинку'),
  })

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    uploadCover.mutate(file)
  }

  const canEdit = userRole === 'owner'

  return (
    <div className={`${sharedStyles.card} ${styles.coverCard}`} style={{ '--accent': accent }}>
      {world.cover_image_url ? (
        <>
          {canEdit && (
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              aria-label="Змінити обкладинку"
              className={styles.coverFileInput}
              onChange={handleFile}
            />
          )}
          <img className={styles.coverImgFull} src={world.cover_image_url} alt={world.name} />
          {canEdit && (
            <div className={styles.coverOverlay}>
              <IconButton
                className={styles.coverAction}
                aria-label="Змінити обкладинку"
                onClick={() => inputRef.current?.click()}
                disabled={uploadCover.isPending}
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton
                className={styles.coverAction}
                aria-label="Видалити обкладинку"
                onClick={() => deleteCover.mutate()}
                disabled={deleteCover.isPending}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </div>
          )}
        </>
      ) : canEdit ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            aria-label="Завантажити обкладинку"
            className={styles.coverFileInput}
            onChange={handleFile}
          />
          <button
            type="button"
            className={styles.coverPlaceholder}
            onClick={() => inputRef.current?.click()}
            disabled={uploadCover.isPending}
          >
            {uploadCover.isPending ? (
              <LinearProgress className={styles.coverProgress} />
            ) : (
              <>
                <PhotoCameraOutlinedIcon className={styles.coverPlaceholderIcon} />
                <span className={styles.coverPlaceholderText}>Завантажити картинку світу</span>
              </>
            )}
          </button>
        </>
      ) : (
        <div className={styles.coverPlaceholder} style={{ cursor: 'default' }}>
          <PhotoCameraOutlinedIcon className={styles.coverPlaceholderIcon} />
          <span className={styles.coverPlaceholderText}>Немає картинки</span>
        </div>
      )}
    </div>
  )
}
