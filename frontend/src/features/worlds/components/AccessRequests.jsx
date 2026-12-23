import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../../api'
import { queryKeys } from '../../../shared/api/queryKeys'
import { stockCoverByKey, stockCoverFor } from '../../../shared/stockImages'
import { formatLocalDate } from '../../../shared/utils/dates'
import { Section } from '../../../shared/ui'
import styles from './AccessRequests.module.css'

/** Вихідні запити на доступ, що ще чекають відповіді. Без запитів розділу немає. */
export function AccessRequests() {
  const { data } = useQuery({
    queryKey: queryKeys.myAccessRequests(),
    queryFn: () => api.get('/world-access-requests/mine/').then((r) => r.data),
    staleTime: 30000,
    retry: 1,
  })
  const requests = Array.isArray(data) ? data : []
  if (requests.length === 0) return null

  return (
    <Section title="Мої запити на доступ">
      <ul className={styles.list}>
        {requests.map((r) => (
          <li key={r.id}>
            <Link to={`/app/worlds/${r.world}`} className={styles.row}>
              <img
                src={
                  r.world_cover_url ||
                  stockCoverByKey(r.world_stock_cover) ||
                  stockCoverFor(r.world)
                }
                alt=""
                loading="lazy"
              />
              <span className={styles.text}>
                <span className={styles.name}>{r.world_name}</span>
                <span className={styles.note}>
                  Чекає на відповідь {r.world_owner_display_name || r.world_owner_username}
                  {r.created_at &&
                    ` з ${formatLocalDate(r.created_at, { day: 'numeric', month: 'long' })}`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}
