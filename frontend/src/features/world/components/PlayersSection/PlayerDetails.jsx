import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import RelationshipList from '../shared/RelationshipList'
import LocationBadgeText from '../shared/LocationBadgeText'
import { ItemFooter } from '../shared/ItemActions'
import { useLocationViewer } from '../shared/locationViewerContext'
import { playerStatus, entityTypes, getPlayerAvatarSrc } from './playerMeta'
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
  const home = locations.find((l) => l.id === player.home_location)

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={ui.head}>
        <PlayerAvatar
          src={getPlayerAvatarSrc(player)}
          name={player.nickname}
          size="lg"
          dead={status === 'dead'}
        />
        <div>
          <p className={ui.kicker}>{entityTypes[player.entity_type] || entityTypes.player}</p>
          <h3 className={ui.title}>{player.nickname}</h3>
        </div>
      </div>

      <div className={`${ui.chips} ${ui.chipsOptional}`}>
        {status !== 'alive' && (
          <span className={ui.chip}>
            <span className={ui.dot} style={{ background: dot }} />
            {label}
          </span>
        )}
        {player.minecraft_username && (
          <span className={ui.chip}>У грі: {player.minecraft_username}</span>
        )}
        {player.faction && <span className={ui.chip}>Фракція: {player.faction}</span>}
        {home ? (
          <button type="button" className={ui.chip} onClick={() => openLocation(home)}>
            Домівка: {home.name}
          </button>
        ) : (
          player.home_location_name && (
            <span className={ui.chip}>Домівка: {player.home_location_name}</span>
          )
        )}
      </div>

      {[player.role_note, player.bio].filter(Boolean).map((text, i) => (
        <p key={i} className={ui.text}>
          <LocationBadgeText text={text} worldId={worldId} locations={locations} />
        </p>
      ))}

      <RelationshipList
        worldId={worldId}
        sourceType="player"
        sourceId={player.id}
        accent={accent}
        canEdit={canEdit}
      />

      {canEdit && (
        <ItemFooter
          onEdit={onEdit}
          menu={[
            {
              label: 'Видалити персонажа',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        />
      )}
    </div>
  )
}
