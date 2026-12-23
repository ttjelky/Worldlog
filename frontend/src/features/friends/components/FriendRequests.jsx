import { Link } from 'react-router-dom'
import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import { controls } from '../../../shared/ui'
import styles from './FriendRequests.module.css'

/** Вхідні заявки в шапці сторінки друзів: видно одразу, відповідь в один клік. */
export default function FriendRequests({ requests, busy, onAccept, onReject }) {
  if (requests.length === 0) return null
  return (
    <div className={styles.requests}>
      <h2>Хочуть дружити</h2>
      <ul>
        {requests.map((f) => (
          <li key={f.id}>
            <Link to={`/app/profile/${f.other_user.username}`} className={styles.person}>
              <UserAvatar user={f.other_user} size="sm" className={styles.avatar} />
              <span>{f.other_user.display_name || f.other_user.username}</span>
            </Link>
            <button
              type="button"
              className={controls.primary}
              disabled={busy}
              onClick={() => onAccept(f.id)}
            >
              Прийняти
            </button>
            <button
              type="button"
              className={controls.quiet}
              disabled={busy}
              onClick={() => onReject(f.id)}
            >
              Відхилити
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
