import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import sharedStyles from '../shared/section.module.css'
import RelationshipButton from '../shared/RelationshipButton'
import RelationshipList from '../shared/RelationshipList'
import LocationBadgeText from '../shared/LocationBadgeText'
import { useLocationViewer } from '../shared/locationViewerContext'
import styles from './PlayersSection.module.css'
import { playerStatus, entityTypes, getPlayerAvatarSrc, metaChipStyle } from './playerMeta'
import PlayerAvatar from './PlayerAvatar'

export default function PlayerDetails({
  player,
  worldId,
  locations,
  accent,
  canEdit,
  onEdit,
  onDelete,
}) {
  const { openLocation } = useLocationViewer()
  const status = player.status || 'alive'
  const [dot, label] = playerStatus[status] || playerStatus.alive
  const avatarSrc = getPlayerAvatarSrc(player)
  const homeLoc = player.home_location ? locations.find((l) => l.id === player.home_location) : null

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <div className={styles.detailsHead}>
        <PlayerAvatar src={avatarSrc} name={player.nickname} size="lg" dead={status === 'dead'} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <h3 className={styles.detailsTitle}>{player.nickname}</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={metaChipStyle}>{entityTypes[player.entity_type] || 'Гравець'}</span>
            {status !== 'alive' && (
              <span
                className={styles.detailsStatus}
                style={{ background: `${dot}80`, color: 'var(--card-ink)' }}
              >
                {label}
              </span>
            )}
            {player.minecraft_username && (
              <span style={metaChipStyle}>MC: {player.minecraft_username}</span>
            )}
            {player.faction && <span style={metaChipStyle}>Фракція: {player.faction}</span>}
            {homeLoc ? (
              <button
                type="button"
                style={{ ...metaChipStyle, cursor: 'pointer', color: 'var(--accent)' }}
                onClick={() => openLocation(homeLoc)}
                title="Відкрити домашню локацію"
              >
                База: {homeLoc.name}
              </button>
            ) : player.home_location_name ? (
              <span style={metaChipStyle}>База: {player.home_location_name}</span>
            ) : null}
          </div>
        </div>
      </div>

      {player.role_note && (
        <p className={styles.detailsRole}>
          <LocationBadgeText
            text={player.role_note}
            worldId={worldId}
            locations={locations}
            small
          />
        </p>
      )}

      {player.bio && (
        <p className={styles.detailsRole} style={{ whiteSpace: 'pre-wrap' }}>
          <LocationBadgeText text={player.bio} worldId={worldId} locations={locations} small />
        </p>
      )}

      <RelationshipList
        worldId={worldId}
        sourceType="player"
        sourceId={player.id}
        canEdit={canEdit}
      />

      <div className={styles.detailsFooter}>
        <div className={styles.actionBtns}>
          <RelationshipButton
            worldId={worldId}
            sourceType="player"
            sourceId={player.id}
            name={player.nickname}
            accent={accent}
            canEdit={canEdit}
            className={styles.actionBtn}
          />
          {canEdit && (
            <>
              <IconButton
                className={styles.actionBtn}
                aria-label="Редагувати персонажа"
                onClick={onEdit}
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton
                className={styles.actionBtn}
                aria-label="Видалити персонажа"
                onClick={onDelete}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
