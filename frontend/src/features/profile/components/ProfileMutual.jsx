import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import api from '../../../api'
import { useAuth } from '../../../authContext'
import { queryKeys } from '../../../shared/api/queryKeys'
import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import styles from './ProfileMutual.module.css'

/**
 * Спільний контекст на чужому профілі: спільні друзі та світи.
 * Рахується клієнт-side з уже кешованих списків.
 */
export default function ProfileMutual({
  username,
  theirWorlds = [],
  sharedWorlds: sharedWorldsProp,
}) {
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()

  const { data: theirFriends = [] } = useQuery({
    queryKey: queryKeys.userFriends(username),
    queryFn: () => api.get(`/users/${username}/friends/`).then((r) => r.data),
    enabled: !!username,
    staleTime: 30000,
  })
  const { data: myFriendships = [] } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
    staleTime: 30000,
  })
  const { data: myWorlds = [] } = useQuery({
    queryKey: queryKeys.worlds(),
    queryFn: () => api.get('/worlds/').then((r) => r.data),
    enabled: !Array.isArray(sharedWorldsProp),
    staleTime: 30000,
  })

  const myFriendIds = new Set(
    myFriendships
      .filter((f) => f.status === 'accepted' && f.other_user)
      .map((f) => f.other_user.id),
  )
  // Себе зі спільних виключаємо (раптом дружба вже є).
  const mutualFriends = theirFriends.filter(
    (u) => myFriendIds.has(u.id) && u.id !== currentUser?.id,
  )
  const sharedWorlds = Array.isArray(sharedWorldsProp)
    ? sharedWorldsProp
    : theirWorlds.filter((w) => new Set(myWorlds.map((m) => m.id)).has(w.id))

  if (mutualFriends.length === 0 && sharedWorlds.length === 0) return null

  return (
    <section className={styles.card} aria-label="Спільне">
      <h3 className={styles.title}>Спільне</h3>
      {mutualFriends.length > 0 && (
        <div className={styles.block}>
          <span className={styles.label}>Спільні друзі ({mutualFriends.length})</span>
          <div className={styles.row}>
            {mutualFriends.slice(0, 7).map((u) => (
              <button
                key={u.id}
                type="button"
                className={styles.avatarBtn}
                title={u.display_name || u.username}
                aria-label={`Профіль ${u.username}`}
                onClick={() => navigate(`/app/profile/${u.username}`)}
              >
                <UserAvatar user={u} size="xs" />
              </button>
            ))}
          </div>
        </div>
      )}
      {sharedWorlds.length > 0 && (
        <div className={styles.block}>
          <span className={styles.label}>Спільні світи ({sharedWorlds.length})</span>
          <div className={styles.worlds}>
            {sharedWorlds.map((w) => (
              <button
                key={w.id}
                type="button"
                className={styles.worldChip}
                onClick={() => navigate(`/app/worlds/${w.id}`)}
              >
                {w.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
