import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import api from '../../../api'
import { queryKeys } from '../../../shared/api/queryKeys'
import { Group } from '../../../shared/components/PixelIcon/icons'
import { EmptyState, SectionHeader, TonalCard } from '../../../shared/ui'
import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import styles from './HomeSections.module.css'

const PREVIEW_LIMIT = 6

export function HomeFriendsSection() {
  const navigate = useNavigate()
  const { data } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
    staleTime: 30000,
    retry: 1,
  })

  const friends = (Array.isArray(data) ? data : []).filter(
    (f) => f.status === 'accepted' && f.other_user,
  )
  const preview = friends.slice(0, PREVIEW_LIMIT)

  return (
    <TonalCard className={styles.sectionCard}>
      <SectionHeader
        icon={Group}
        title="Мої друзі"
        count={friends.length}
        actions={
          <button
            type="button"
            className={styles.sectionLink}
            onClick={() => navigate('/app/friends')}
          >
            Усі друзі
            <ArrowForwardIcon fontSize="small" />
          </button>
        }
      />

      {preview.length > 0 ? (
        <div className={styles.friendsList}>
          {preview.map((f) => (
            <button
              key={f.id}
              type="button"
              className={styles.friendTile}
              onClick={() => navigate(`/app/profile/${f.other_user.username}`)}
            >
              <UserAvatar user={f.other_user} size="sm" />
              <span className={styles.friendMeta}>
                <span className={styles.friendName}>
                  {f.other_user.display_name || f.other_user.username}
                </span>
                <span className={styles.friendHandle}>@{f.other_user.username}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          message="Поки немає друзів. Знайди команду через пошук."
          action={
            <button
              type="button"
              className={styles.softPillBtn}
              onClick={() => navigate('/app/friends')}
            >
              Знайти друзів
            </button>
          }
        />
      )}
    </TonalCard>
  )
}
