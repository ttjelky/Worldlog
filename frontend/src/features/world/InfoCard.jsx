import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { WorldAccessList } from './components/ParticipantsSection/ParticipantsSection'
import sharedStyles from './components/shared/section.module.css'
import { useExpandableCard } from './components/shared/ExpandableCard'
import styles from './WorldDetail.module.css'

export default function InfoCard({ world, worldId, userRole, accent }) {
  const stats = [
    ['Гравці', world.players_count],
    ['Локації', world.locations_count],
    ['Todo', `${world.todos_done}/${world.todos_count}`],
    ['Події', world.history_count],
  ]

  // Той самий ключ, що й у WorldAccessList, — дані беруться з кешу без дубля запиту
  const { data: members = [] } = useQuery({
    queryKey: queryKeys.memberships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/memberships/`).then((r) => r.data),
  })

  const { open, modal } = useExpandableCard()
  const cardRef = useRef(null)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    if (modal) return undefined
    const el = cardRef.current
    if (!el) return undefined
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 1)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [modal, world])

  return (
    <div
      ref={cardRef}
      className={`${sharedStyles.card} ${styles.infoCard} ${modal ? styles.infoCardExpanded : ''}`}
      style={{ '--accent': accent }}
    >
      <h2 className={styles.infoTitle}>{world.name}</h2>
      <p className={styles.infoDesc}>{world.description || 'Немає опису'}</p>
      <div className={styles.metaRow}>
        {world.seed && <span className={styles.metaChip}>Сід: {world.seed}</span>}
        {world.game_version && <span className={styles.metaChip}>Версія: {world.game_version}</span>}
        {world.server_address && <span className={styles.metaChip}>Сервер: {world.server_address}</span>}
        {world.start_date && <span className={styles.metaChip}>Початок: {world.start_date}</span>}
        <span className={styles.metaChip}>Власник: {world.owner_username}</span>
        <span className={styles.metaChip}>Мають доступ: {members.length + 1}</span>
      </div>
      <div className={styles.statsMini}>
        {stats.map(([label, value]) => (
          <div key={label} className={styles.statTile}>
            <span className={styles.statValue}>{value}</span>
            <span className={styles.statLabel}>{label}</span>
          </div>
        ))}
      </div>
      <WorldAccessList worldId={worldId} userRole={userRole} world={world} accent={accent} />
      {!modal && overflowing && (
        <div className={styles.showMoreFade}>
          <button
            type="button"
            className={styles.showMoreBtn}
            onClick={(e) => {
              e.stopPropagation()
              open()
            }}
          >
            Показати більше
          </button>
        </div>
      )}
    </div>
  )
}
