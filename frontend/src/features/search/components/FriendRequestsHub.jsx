import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import styles from '../SearchPage.module.css'

export default function FriendRequestsHub({ requests, busy, onAccept, onReject, onNavigate }) {
  return (
    <section className={styles.hubSection} aria-label="Запити в друзі">
      <h2 className={styles.hubTitle}>
        Запити <span className={styles.hubCount}>{requests.length}</span>
      </h2>
      <div className={styles.userList}>
        {requests.map((f) =>
          f.other_user ? (
            <div key={f.id} className={styles.userRow}>
              <button
                type="button"
                className={styles.userMain}
                onClick={() => onNavigate(`/app/profile/${f.other_user.username}`)}
              >
                <UserAvatar user={f.other_user} size="sm" />
                <span className={styles.userName}>
                  {f.other_user.display_name || f.other_user.username}
                </span>
              </button>
              <div className={styles.userActions}>
                <button
                  type="button"
                  className={styles.miniAccept}
                  onClick={() => onAccept(f.id)}
                  disabled={busy}
                  aria-label="Прийняти запит"
                >
                  <CheckIcon fontSize="small" />
                </button>
                <button
                  type="button"
                  className={styles.miniReject}
                  onClick={() => onReject(f.id)}
                  disabled={busy}
                  aria-label="Відхилити запит"
                >
                  <CloseIcon fontSize="small" />
                </button>
              </div>
            </div>
          ) : null,
        )}
      </div>
    </section>
  )
}
