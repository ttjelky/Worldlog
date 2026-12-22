import { Avatar } from '@mui/material'
import styles from './PlayersSection.module.css'

export default function PlayerAvatar({ src, name, size, dead }) {
  return (
    <Avatar
      src={src || undefined}
      className={`${styles.avatar} ${size === 'lg' ? styles.avatarLg : ''} ${
        dead ? styles.avatarDead : ''
      }`}
    >
      {(name || '?')[0].toUpperCase()}
    </Avatar>
  )
}
