import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { useFeedback } from '../../shared/feedback/FeedbackProvider'
import { WorldAccessList } from './components/ParticipantsSection/ParticipantsSection'
import sharedStyles from './components/shared/section.module.css'
import { useExpandableCard } from './components/shared/ExpandableCard'
import styles from './WorldDetail.module.css'

export default function InfoCard({ world, worldId, userRole, accent }) {
  const qc = useQueryClient()
  const inputRef = useRef(null)
  const { notify } = useFeedback()
  const [confirmDeleteCover, setConfirmDeleteCover] = useState(false)
  const isOwner = userRole === 'owner'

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
    onSuccess: () => {
      setConfirmDeleteCover(false)
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
      notify('Обкладинку видалено')
    },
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

  const primaryStats = [
    ['Персонажі', world.players_count ?? 0],
    ['Локації', world.locations_count ?? 0],
    ['Задачі', `${world.todos_done ?? 0}/${world.todos_count ?? 0}`],
    ['Події', world.history_count ?? 0],
  ]

  const secondaryStats = [
    ['Нотатки', world.notes_count ?? 0],
    ['Проєкти', world.projects_count ?? 0],
    ['Ідеї', world.ideas_count ?? 0],
    ['Вікі', world.wiki_count ?? 0],
  ]

  // Той самий ключ, що й у WorldAccessList, — дані беруться з кешу без дубля запиту
  const { data: members = [] } = useQuery({
    queryKey: queryKeys.memberships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/memberships/`).then((r) => r.data),
  })

  const { open, modal } = useExpandableCard()
  const cardRef = useRef(null)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    if (modal) return undefined
    const el = cardRef.current
    if (!el) return undefined
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 1)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [modal, world])

  const showCoverPanel = Boolean(world.cover_image_url) || isOwner

  return (
    <div
      ref={cardRef}
      className={`${sharedStyles.card} ${styles.infoCard} ${modal ? styles.infoCardExpanded : ''}`}
      style={{ '--accent': accent }}
    >
      <div className={`${styles.heroGrid} ${!showCoverPanel ? styles.heroGridSingle : ''}`}>
        <div className={styles.heroMain}>
          <h2 className={styles.infoTitle}>{world.name}</h2>
          <p className={styles.infoDesc}>{world.description || 'Немає опису'}</p>
          <div className={styles.metaRow}>
            {world.seed && (
              <button
                type="button"
                className={styles.metaChip}
                style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                title="Натисни, щоб скопіювати сід"
                onClick={(e) => {
                  e.stopPropagation()
                  navigator.clipboard?.writeText(String(world.seed)).then(() => {
                    notify('Сід скопійовано')
                  }).catch(() => {})
                }}
              >
                Сід: {world.seed}
              </button>
            )}
            {world.game_version && <span className={styles.metaChip}>Версія: {world.game_version}</span>}
            {world.server_address && (
              <button
                type="button"
                className={styles.metaChip}
                style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                title="Натисни, щоб скопіювати адресу сервера"
                onClick={(e) => {
                  e.stopPropagation()
                  navigator.clipboard?.writeText(String(world.server_address)).then(() => {
                    notify('Адресу сервера скопійовано')
                  }).catch(() => {})
                }}
              >
                Сервер: {world.server_address}
              </button>
            )}
            {world.start_date && <span className={styles.metaChip}>Початок: {world.start_date}</span>}
            <span className={styles.metaChip}>Власник: {world.owner_username}</span>
            <span className={styles.metaChip}>Команда: {members.length + 1}</span>
          </div>
          <div className={styles.statsMini}>
            {primaryStats.map(([label, value]) => (
              <div key={label} className={styles.statTile}>
                <span className={styles.statValue}>{value}</span>
                <span className={styles.statLabel}>{label}</span>
              </div>
            ))}
          </div>
          {modal && (
            <div className={styles.statsSecondary}>
              {secondaryStats.map(([label, value]) => (
                <div key={label} className={styles.statTile}>
                  <span className={styles.statValue}>{value}</span>
                  <span className={styles.statLabel}>{label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {showCoverPanel && (
          <div className={styles.heroCoverWrap}>
            {isOwner && (
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                aria-label={world.cover_image_url ? 'Змінити обкладинку' : 'Завантажити обкладинку'}
                className={styles.coverFileInput}
                onChange={handleFile}
              />
            )}
            {world.cover_image_url ? (
              <>
                <img className={styles.coverImgFull} src={world.cover_image_url} alt={world.name} />
                {isOwner && (
                  <div className={styles.coverOverlay}>
                    <IconButton
                      className={styles.coverAction}
                      aria-label="Змінити обкладинку"
                      onClick={(e) => {
                        e.stopPropagation()
                        inputRef.current?.click()
                      }}
                      disabled={uploadCover.isPending}
                    >
                      <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      className={styles.coverAction}
                      aria-label="Видалити обкладинку"
                      onClick={(e) => {
                        e.stopPropagation()
                        setConfirmDeleteCover(true)
                      }}
                      disabled={deleteCover.isPending}
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                className={styles.coverPlaceholder}
                onClick={(e) => {
                  e.stopPropagation()
                  inputRef.current?.click()
                }}
                disabled={uploadCover.isPending}
              >
                {uploadCover.isPending ? (
                  <LinearProgress className={styles.coverProgress} />
                ) : (
                  <>
                    <PhotoCameraOutlinedIcon className={styles.coverPlaceholderIcon} />
                    <span className={styles.coverPlaceholderText}>Додати обкладинку світу</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {modal && (
        <WorldAccessList worldId={worldId} userRole={userRole} world={world} accent={accent} />
      )}

      {!modal && overflowing && (
        <div className={styles.showMoreFade}>
          <button
            type="button"
            className={styles.showMoreBtn}
            onClick={(e) => {
              e.stopPropagation()
              open()
            }}
          >
            Паспорт і команда
          </button>
        </div>
      )}

      <Dialog
        open={confirmDeleteCover}
        onClose={() => !deleteCover.isPending && setConfirmDeleteCover(false)}
        maxWidth="xs"
        slotProps={{
          paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
        }}
      >
        <DialogTitle>Видалити обкладинку?</DialogTitle>
        <DialogContent>
          <p style={{ margin: 0 }}>Обкладинку світу буде видалено без можливості відновлення.</p>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button
            onClick={() => setConfirmDeleteCover(false)}
            className={sharedStyles.dialogBtnCancel}
            disabled={deleteCover.isPending}
          >
            Скасувати
          </Button>
          <Button
            onClick={() => deleteCover.mutate()}
            className={sharedStyles.dialogBtnSubmit}
            disabled={deleteCover.isPending}
          >
            {deleteCover.isPending ? 'Видалення…' : 'Видалити'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
