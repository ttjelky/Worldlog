import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import CloseIcon from '@mui/icons-material/Close'
import CheckIcon from '@mui/icons-material/Check'
import api from '../../../api'
import { queryKeys } from '../../api/queryKeys'
import { useNotifications } from '../../notifications/notificationContext'
import { useFeedback } from '../../feedback/feedbackContext'
import { hasMuiModalOpen, isTopModal, popModal, pushModal } from '../../utils/modalStack'
import { formatRelativeTime } from '../../utils/dates'
import { Sparkle } from '../PixelIcon/icons'
import { EmptyState } from '../../ui'
import UserAvatar from '../UserAvatar/UserAvatar'
import styles from './NotificationsPanel.module.css'

const TYPE_META = {
  friend_request: { label: 'Запит у друзі' },
  friend_accepted: { label: 'Друзі' },
  world_access_request: { label: 'Запит доступу до світу' },
  world_access_accepted: { label: 'Доступ надано' },
  world_access_rejected: { label: 'Доступ відхилено' },
}

export default function NotificationsPanel({ onClose }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const {
    notifications = [],
    unreadCount = 0,
    isLoading = false,
    markAsRead,
    markAllAsRead,
  } = useNotifications() || {}
  const [markingAll, setMarkingAll] = useState(false)

  const handleMarkAll = async () => {
    if (!markAllAsRead || markingAll) return
    setMarkingAll(true)
    try {
      await markAllAsRead()
    } finally {
      setMarkingAll(false)
    }
  }

  const { notify } = useFeedback()
  const reviewAccess = (id, action) =>
    api.post(`/world-access-requests/${id}/${action}/`).then(() => {
      qc.invalidateQueries({ queryKey: queryKeys.notifications() })
      qc.invalidateQueries({ queryKey: queryKeys.accessRequests() })
      qc.invalidateQueries({ queryKey: queryKeys.memberships() })
    })
  const acceptAccess = useMutation({
    mutationFn: (id) => reviewAccess(id, 'accept'),
    onError: (err) => notify(err?.response?.data?.detail || 'Не вдалося прийняти запит'),
  })
  const rejectAccess = useMutation({
    mutationFn: (id) => reviewAccess(id, 'reject'),
    onError: (err) => notify(err?.response?.data?.detail || 'Не вдалося відхилити запит'),
  })
  const reviewBusy = acceptAccess.isPending || rejectAccess.isPending

  const modalIdRef = useRef(null)
  if (!modalIdRef.current) modalIdRef.current = Symbol('notifications-panel')

  useEffect(() => {
    const modalId = modalIdRef.current
    pushModal(modalId)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (e.defaultPrevented || !isTopModal(modalId) || hasMuiModalOpen()) return
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      popModal(modalId)
    }
  }, [onClose])

  const openItem = (n) => {
    markAsRead?.(n.id)
    onClose()
    if (n.notification_type === 'friend_request') {
      navigate('/app/friends?tab=requests')
    } else if (n.notification_type === 'friend_accepted') {
      navigate('/app/friends')
    } else if (
      (n.notification_type === 'world_access_accepted' ||
        n.notification_type === 'world_access_request') &&
      n.world_id
    ) {
      navigate(`/app/worlds/${n.world_id}`)
    } else if (n.notification_type.startsWith('world_access')) {
      navigate('/app/worlds')
    }
  }

  const actAccess = (n, action) => {
    const fn = action === 'accept' ? acceptAccess.mutate : rejectAccess.mutate
    fn(n.access_request, { onSuccess: () => markAsRead?.(n.id) })
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <aside
        className={styles.panel}
        role="dialog"
        aria-label="Сповіщення"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <span className={styles.titleIcon} aria-hidden="true">
              <Sparkle size={16} />
            </span>
            <h2 className={styles.title}>Сповіщення</h2>
            {unreadCount > 0 && <span className={styles.count}>{unreadCount}</span>}
          </div>
          <div className={styles.headerActions}>
            {unreadCount > 0 && (
              <button
                type="button"
                className={styles.readAllBtn}
                onClick={handleMarkAll}
                disabled={markingAll}
              >
                Прочитати все
              </button>
            )}
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Закрити"
            >
              <CloseIcon fontSize="small" />
            </button>
          </div>
        </div>

        <div className={styles.list}>
          {isLoading && <p className={styles.hint}>Завантаження…</p>}

          {!isLoading && notifications.length === 0 && (
            <EmptyState message="Поки що немає сповіщень." />
          )}

          {notifications.map((n) => {
            const meta = TYPE_META[n.notification_type] || { label: 'Сповіщення' }
            const canReview =
              n.notification_type === 'world_access_request' &&
              n.access_request != null &&
              n.access_request_status === 'pending'
            return (
              <div
                key={n.id}
                className={`${styles.item} ${!n.is_read ? styles.unread : ''}`}
                onClick={() => {
                  if (!canReview) openItem(n)
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !canReview) {
                    e.preventDefault()
                    openItem(n)
                  }
                }}
              >
                <UserAvatar
                  username={n.from_user_username || ''}
                  avatarUrl={n.from_user_avatar_url}
                  size="sm"
                />
                <div className={styles.itemContent}>
                  <span className={styles.itemLabel}>{meta.label}</span>
                  <span className={styles.itemMessage}>{n.message}</span>
                  <span className={styles.itemTime}>{formatRelativeTime(n.created_at)}</span>
                </div>
                {canReview && (
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.acceptBtn}
                      onClick={() => actAccess(n, 'accept')}
                      disabled={reviewBusy}
                      aria-label="Прийняти"
                    >
                      <CheckIcon fontSize="small" />
                    </button>
                    <button
                      type="button"
                      className={styles.rejectBtn}
                      onClick={() => actAccess(n, 'reject')}
                      disabled={reviewBusy}
                      aria-label="Відхилити"
                    >
                      <CloseIcon fontSize="small" />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </aside>
    </div>
  )
}
