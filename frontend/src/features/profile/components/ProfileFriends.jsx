import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../../api'
import { useAuth } from '../../../authContext'
import { queryKeys } from '../../../shared/api/queryKeys'
import Group from '@mui/icons-material/GroupOutlined'
import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import { EmptyNote, Section, controls } from '../../../shared/ui'
import styles from './ProfileFriends.module.css'

const SHOWN = 12
// До стількох друзів показуємо широкими плитками на весь ряд
const FEW = 3

/** Друзі гравця: обличчя з іменами. На чужому профілі спільні друзі йдуть першими. */
export default function ProfileFriends({ username, isOwnProfile }) {
  const { user: currentUser } = useAuth()
  const { data: friends = [], isLoading } = useQuery({
    queryKey: queryKeys.userFriends(username),
    queryFn: () => api.get(`/users/${username}/friends/`).then((r) => r.data),
    enabled: !!username,
    staleTime: 30000,
  })
  const { data: myFriendships = [] } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
    enabled: !isOwnProfile,
    staleTime: 30000,
  })

  const myFriendIds = new Set(
    myFriendships
      .filter((f) => f.status === 'accepted' && f.other_user)
      .map((f) => f.other_user.id),
  )
  const isMutual = (u) => !isOwnProfile && u.id !== currentUser?.id && myFriendIds.has(u.id)
  const ordered = [...friends].sort((a, b) => Number(isMutual(b)) - Number(isMutual(a)))
  const hidden = ordered.length - SHOWN

  return (
    <Section
      id="profile-friends"
      icon={Group}
      title="Друзі"
      actions={
        isOwnProfile && (
          <Link to="/app/friends" className={controls.quiet}>
            {friends.length > 0 ? 'Усі друзі' : 'Знайти друзів'}
          </Link>
        )
      }
    >
      {friends.length === 0 ? (
        <EmptyNote>{isLoading ? 'Завантаження…' : 'Поки нікого немає.'}</EmptyNote>
      ) : (
        <ul className={`${styles.list} ${ordered.length <= FEW ? styles.few : ''}`}>
          {ordered.slice(0, SHOWN).map((u) => (
            <li key={u.id}>
              <Link to={`/app/profile/${u.username}`} className={styles.friend}>
                <UserAvatar user={u} size="lg" className={styles.avatar} />
                <span className={styles.text}>
                  <span className={styles.name}>{u.display_name || u.username}</span>
                  {isMutual(u) && <span className={styles.mutual}>спільний друг</span>}
                </span>
              </Link>
            </li>
          ))}
          {hidden > 0 && <li className={styles.more}>і ще {hidden}</li>}
        </ul>
      )}
    </Section>
  )
}
