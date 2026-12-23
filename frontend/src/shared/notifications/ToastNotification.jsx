import UserAvatar from '../components/UserAvatar/UserAvatar'
import CloseIcon from '@mui/icons-material/Close'
import { useNotifications } from './notificationContext'
import { notificationText } from './notificationText'
import styles from './ToastNotification.module.css'

const TITLES = {
  friend_request: 'Новий запит у друзі',
  friend_accepted: 'Запит у друзі прийнято',
  world_access_request: 'Запит доступу до світу',
  world_access_accepted: 'Доступ надано',
  world_access_rejected: 'Доступ відхилено',
}

export default function ToastNotification() {
  const { toasts, dismissToast, navigateToRequest } = useNotifications()

  if (!toasts.length) return null

  return (
    <div className={styles.container} aria-live="polite" aria-label="Сповіщення">
      {toasts.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          onDismiss={dismissToast}
          onClick={navigateToRequest}
        />
      ))}
    </div>
  )
}

function ToastItem({ toast, onDismiss, onClick }) {
  const { notification } = toast
  const text = notificationText(notification)

  const handleClick = () => {
    onClick(notification)
    onDismiss(toast.id)
  }

  const handleDismiss = (e) => {
    e.stopPropagation()
    onDismiss(toast.id)
  }

  return (
    <div
      className={`${styles.toast} ${toast.visible ? '' : styles.leaving}`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        // Клавіша на кнопці «Закрити» не має відкривати сповіщення
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') handleClick()
      }}
      aria-label={`${text}. Натисни, щоб перейти.`}
    >
      <div className={styles.iconWrap}>
        <UserAvatar
          username={notification.from_user_username}
          displayName={notification.from_user_display_name}
          avatarUrl={notification.from_user_avatar_url}
          size="sm"
        />
      </div>
      <div className={styles.content}>
        <p className={styles.title}>{TITLES[notification.notification_type] || 'Сповіщення'}</p>
        <p className={styles.message}>{text}</p>
      </div>
      <button
        className={styles.closeBtn}
        onClick={handleDismiss}
        aria-label="Закрити"
        type="button"
      >
        <CloseIcon sx={{ fontSize: 18 }} />
      </button>
    </div>
  )
}
