import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { useExpandableCard } from '../shared/expandableCardContext'
import RelationshipButton from '../shared/RelationshipButton'
import styles from './PlayersSection.module.css'
import { playerStatus, getPlayerAvatarSrc } from './playerMeta'
import PlayerAvatar from './PlayerAvatar'

export default function PlayerRow({ player: p, worldId, accent, canEdit, onEdit, onDelete }) {
  const { open } = useExpandableCard()
  const status = p.status || 'alive'
  const [dot, label] = playerStatus[status] || playerStatus.alive
  const avatarSrc = getPlayerAvatarSrc(p)
  const handleEdit = (e) => {
    e.stopPropagation()
    onEdit(p)
    open()
  }

  const subtitleParts = [
    p.entity_type === 'npc' ? 'NPC' : null,
    p.faction || null,
    p.role_note || null,
  ].filter(Boolean)

  return (
    <div className={styles.playerRow}>
      <PlayerAvatar src={avatarSrc} name={p.nickname} dead={status === 'dead'} />
      <div className={styles.playerInfo}>
        <div className={styles.playerName}>{p.nickname}</div>
        <div className={styles.playerRole}>{subtitleParts.join(' · ') || 'Немає опису'}</div>
      </div>
      {status !== 'alive' && (
        <span
          className={styles.statusChip}
          style={{ background: `${dot}80`, color: 'var(--card-ink)' }}
        >
          {label}
        </span>
      )}
      <div className={styles.rowActions}>
        <RelationshipButton
          worldId={worldId}
          sourceType="player"
          sourceId={p.id}
          name={p.nickname}
          accent={accent}
          canEdit={canEdit}
        />
        {canEdit && (
          <>
            <IconButton size="small" aria-label="Редагувати персонажа" onClick={handleEdit}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label="Видалити персонажа"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(p)
              }}
            >
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </>
        )}
      </div>
    </div>
  )
}
