import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import styles from '../SearchPage.module.css'

export default function UserRow({ user, action, busy, onAdd, onCancel, onAccept, onNavigate }) {
  return (
    <div className={styles.userRow}>
      <button
        type="button"
        className={styles.userMain}
        onClick={() => onNavigate(`/app/profile/${user.username}`)}
      >
        <UserAvatar user={user} size="sm" />
        <span className={styles.userName}>{user.display_name || user.username}</span>
      </button>
      {action.kind === 'add' && (
        <button type="button" className={styles.addBtn} onClick={onAdd} disabled={busy}>
          Додати
        </button>
      )}
      {action.kind === 'cancel' && (
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={() => onCancel(action.id)}
          disabled={busy}
        >
          Скасувати
        </button>
      )}
      {action.kind === 'friends' && <span className={styles.stateBadge}>У друзях</span>}
      {action.kind === 'accept' && (
        <button
          type="button"
          className={styles.addBtn}
          onClick={() => onAccept(action.id)}
          disabled={busy}
        >
          Прийняти
        </button>
      )}
      {action.kind === 'open' && null}
    </div>
  )
}
