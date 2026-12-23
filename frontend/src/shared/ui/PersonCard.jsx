import { Link } from 'react-router-dom'
import UserAvatar from '../components/UserAvatar/UserAvatar'
import { avatarColor } from '../components/UserAvatar/avatarColor'
import { plural } from '../utils/plural'
import styles from './PersonCard.module.css'

function describe({ worlds_count: worlds = 0, friends_count: friends = 0 }) {
  return [
    worlds > 0 && `${worlds} ${plural(worlds, ['світ', 'світи', 'світів'])}`,
    friends > 0 && `${friends} ${plural(friends, ['друг', 'друзі', 'друзів'])}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function PersonGrid({ children }) {
  return <div className={styles.grid}>{children}</div>
}

/**
 * Гравець: смуга з обкладинкою профілю, аватар, імʼя і дії. На телефоні
 * стискається в рядок. corner: маленька дія в кутку, children: основні дії.
 */
export function PersonCard({ user, note, corner, children }) {
  const caption = note || describe(user) || `@${user.username}`
  return (
    <article
      className={`${styles.person} ${styles.card}`}
      style={{ '--tone': avatarColor(user.username) }}
    >
      <div className={styles.band}>
        {user.cover_url && <img src={user.cover_url} alt="" loading="lazy" />}
      </div>
      <UserAvatar user={user} size="md" className={styles.avatar} />
      <div className={styles.text}>
        <Link to={`/app/profile/${user.username}`} className={styles.name}>
          {user.display_name || user.username}
        </Link>
        <span className={styles.caption}>{caption}</span>
      </div>
      {children && <div className={styles.actions}>{children}</div>}
      {corner && <div className={styles.corner}>{corner}</div>}
    </article>
  )
}
