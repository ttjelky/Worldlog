import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import { TEAM } from '../landingData'
import styles from './TeamDemo.module.css'

export default function TeamDemo() {
  return (
    <ul className={styles.team}>
      {TEAM.map(({ name, role, can }) => (
        <li key={name}>
          <UserAvatar username={name} size="sm" />
          <div>
            <span className={styles.name}>{name}</span>
            <span className={styles.role}>
              {role}, {can}
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}
