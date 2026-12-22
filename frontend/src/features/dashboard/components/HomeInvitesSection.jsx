import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import api from '../../../api'
import { queryKeys } from '../../../shared/api/queryKeys'
import { formatLocalDate } from '../../../shared/utils/dates'
import { stockCoverByKey, stockCoverFor } from '../../../shared/stockImages'
import { Sparkle } from '../../../shared/components/PixelIcon/icons'
import { SectionHeader, TonalCard } from '../../../shared/ui'
import styles from './HomeSections.module.css'

/**
 * «Мої запити на доступ»: вихідні PENDING-запити поточного користувача.
 * Без запитів секція не рендериться взагалі.
 */
export function HomeInvitesSection() {
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(false)
  const { data } = useQuery({
    queryKey: queryKeys.myAccessRequests(),
    queryFn: () => api.get('/world-access-requests/mine/').then((r) => r.data),
    staleTime: 30000,
    retry: 1,
  })

  const invites = Array.isArray(data) ? data : []
  if (invites.length === 0) return null
  const visible = expanded ? invites : invites.slice(0, 1)

  return (
    <TonalCard className={styles.sectionCard}>
      <SectionHeader
        icon={Sparkle}
        title="Мої запити на доступ"
        count={invites.length}
        actions={
          invites.length > 1 ? (
            <button
              type="button"
              className={styles.sectionLink}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? 'Згорнути' : `Показати всі (${invites.length})`}
            </button>
          ) : null
        }
      />
      <div className={styles.invitesStack}>
        {visible.map((item) => {
          const coverSrc =
            item.world_cover_url ||
            stockCoverByKey(item.world_stock_cover) ||
            stockCoverFor(item.world)
          return (
            <div
              key={item.id}
              className={styles.inviteCard}
              role="button"
              tabIndex={0}
              onClick={() => item.world && navigate(`/app/worlds/${item.world}`)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && item.world) {
                  e.preventDefault()
                  navigate(`/app/worlds/${item.world}`)
                }
              }}
              style={{ cursor: item.world ? 'pointer' : 'default' }}
            >
              {coverSrc && (
                <div className={styles.inviteCoverWrap} aria-hidden="true">
                  <img
                    src={coverSrc}
                    alt=""
                    className={styles.inviteCover}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              )}
              <div className={styles.inviteInfo}>
                <span className={styles.inviteName}>{item.world_name}</span>
                <span className={styles.inviteMeta}>
                  Власник @{item.world_owner_username}
                  {item.created_at
                    ? ` · запит від ${formatLocalDate(item.created_at, { day: 'numeric', month: 'long' })}`
                    : ''}
                </span>
              </div>
              <span className={styles.inviteChip}>Очікує підтвердження</span>
            </div>
          )
        })}
      </div>
    </TonalCard>
  )
}
