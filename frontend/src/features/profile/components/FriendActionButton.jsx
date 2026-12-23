import CheckIcon from '@mui/icons-material/Check'
import PersonAddIcon from '@mui/icons-material/PersonAddAltOutlined'
import { useAuth } from '../../../authContext'
import { controls } from '../../../shared/ui'
import { getFriendshipAction } from '../../../shared/utils/friendship'
import styles from './FriendActionButton.module.css'

export default function FriendActionButton({ friendship, actions }) {
  const { user: currentUser } = useAuth()
  const busy = actions.pending != null
  const { kind } = getFriendshipAction(friendship, currentUser?.id)

  if (kind === 'add') {
    return (
      <button type="button" className={controls.primary} onClick={actions.onSend} disabled={busy}>
        <PersonAddIcon fontSize="small" />
        Додати в друзі
      </button>
    )
  }
  if (kind === 'cancel') {
    return (
      <>
        <span className={styles.state}>Запит надіслано</span>
        <button type="button" className={controls.quiet} onClick={actions.onCancel} disabled={busy}>
          Скасувати
        </button>
      </>
    )
  }
  if (kind === 'accept') {
    return (
      <>
        <button
          type="button"
          className={controls.primary}
          onClick={actions.onAccept}
          disabled={busy}
        >
          Прийняти запит
        </button>
        <button type="button" className={controls.quiet} onClick={actions.onReject} disabled={busy}>
          Відхилити
        </button>
      </>
    )
  }
  if (kind === 'friends') {
    return (
      <>
        <span className={styles.state}>
          <CheckIcon fontSize="small" />
          Ви друзі
        </span>
        <button type="button" className={controls.quiet} onClick={actions.onRemove} disabled={busy}>
          Видалити з друзів
        </button>
      </>
    )
  }
  if (kind === 'blocked') return <span className={styles.state}>Доступ обмежено</span>
  return null
}
