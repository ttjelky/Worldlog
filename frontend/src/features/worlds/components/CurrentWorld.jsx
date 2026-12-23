import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../../api'
import { queryKeys } from '../../../shared/api/queryKeys'
import { getWorldCoverUrl } from '../../../shared/stockImages'
import { formatLocalDate, isOverdueDate, parseLocalDate } from '../../../shared/utils/dates'
import { plural } from '../../../shared/utils/plural'
import { getWorldTheme } from '../../world/themes'
import { pickNextTodos } from '../worldsList'
import { PageHero } from '../../../shared/ui'
import styles from './CurrentWorld.module.css'

// Довші назви йдуть меншим кеглем, щоб не закривати обкладинку
const LONG_NAME = 20

function worldDay(startDate) {
  const start = parseLocalDate(startDate)
  if (!start) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const day = Math.round((today - start) / 86400000) + 1
  return day >= 1 ? day : null
}

function describe(world) {
  const day = worldDay(world.start_date)
  const { players_count: players = 0, locations_count: locations = 0 } = world
  return [
    day && `День ${day}`,
    players > 0 && `${players} ${plural(players, ['персонаж', 'персонажі', 'персонажів'])}`,
    locations > 0 && `${locations} ${plural(locations, ['локація', 'локації', 'локацій'])}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function NextTodos({ world }) {
  const { data: todos = [] } = useQuery({
    queryKey: queryKeys.todos(world.id),
    queryFn: () => api.get(`/worlds/${world.id}/todos/`).then((r) => r.data),
    enabled: world.todos_count > 0,
  })
  const next = pickNextTodos(Array.isArray(todos) ? todos : [])
  if (next.length === 0) return null

  return (
    <div className={styles.todos}>
      <h2>Далі у світі</h2>
      <ul>
        {next.map((t) => (
          <li key={t.id}>
            <Link to={`/app/worlds/${world.id}?section=todos`}>
              <span className={styles.todoTitle}>{t.title}</span>
              {t.due_date && (
                <span className={styles.todoDate}>
                  {isOverdueDate(t.due_date) ? 'прострочено, ' : 'до '}
                  {formatLocalDate(t.due_date, { day: 'numeric', month: 'short' })}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Верх сторінки світів: останній відкритий світ на всю ширину. */
export function CurrentWorld({ world }) {
  const facts = describe(world)
  return (
    <PageHero
      label="Останній світ"
      cover={getWorldCoverUrl(world)}
      color={getWorldTheme(world.theme).accentRed}
      title={world.name}
      longTitle={world.name.length > LONG_NAME}
      aside={<NextTodos world={world} />}
    >
      {world.description && <p className={styles.description}>{world.description}</p>}
      {facts && <p className={styles.facts}>{facts}</p>}
      <Link to={`/app/worlds/${world.id}`} className={styles.open}>
        Продовжити
      </Link>
    </PageHero>
  )
}

/** Те саме місце для нового гравця, у якого ще немає світів. */
export function FirstWorld({ onCreate }) {
  return (
    <PageHero
      label="Перший світ"
      cover="/world-covers/sky-temple.jpg"
      color="#2F6690"
      title="Створи свій світ"
    >
      <p className={styles.description}>Тут житимуть твої локації, персонажі, задачі та історія.</p>
      <button type="button" className={styles.open} onClick={onCreate}>
        Новий світ
      </button>
    </PageHero>
  )
}

export function CurrentWorldSkeleton() {
  return <div className={styles.skeleton} role="status" aria-label="Завантаження" />
}
