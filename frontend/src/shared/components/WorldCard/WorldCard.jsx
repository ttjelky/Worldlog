import { Link } from 'react-router-dom'
import { getWorldTheme } from '../../../features/world/themes'
import { getWorldCoverUrl } from '../../stockImages'
import { plural } from '../../utils/plural'
import styles from './WorldCard.module.css'

function describe(world, showOwner) {
  return [
    showOwner && world.owner_username,
    world.game_version,
    world.todos_count > 0 &&
      `${world.todos_done} з ${world.todos_count} ${plural(world.todos_count, ['задачі', 'задач', 'задач'])}`,
    // Чужі світи й так видно лише публічні
    !showOwner && world.is_public && 'публічний',
  ]
    .filter(Boolean)
    .join(' · ')
}

export function WorldGrid({ children }) {
  return <div className={styles.grid}>{children}</div>
}

/**
 * Світ: обкладинка на всю картку, що внизу розчиняється в кольорі біому, як у шапці
 * світу. action: дія для чужого світу.
 */
export default function WorldCard({ world, showOwner = false, action = null }) {
  const meta = describe(world, showOwner)
  return (
    <article className={styles.card} style={{ '--biome': getWorldTheme(world.theme).accentRed }}>
      <img
        className={styles.cover}
        src={getWorldCoverUrl(world)}
        alt=""
        loading="lazy"
        decoding="async"
      />
      <div className={styles.body}>
        <h3 className={styles.name}>
          <Link to={`/app/worlds/${world.id}`}>{world.name}</Link>
        </h3>
        {world.description && <p className={styles.description}>{world.description}</p>}
        {meta && <p className={styles.meta}>{meta}</p>}
        {action && <div className={styles.action}>{action}</div>}
      </div>
    </article>
  )
}
