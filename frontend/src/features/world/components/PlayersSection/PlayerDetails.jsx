import { useRef, useState } from 'react'
import AddPhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import RelationshipList from '../shared/RelationshipList'
import { InlineText, InlineTitle } from '../shared/InlineEdit'
import { ItemFooter } from '../shared/ItemActions'
import { useLocationViewer } from '../shared/locationViewerContext'
import { ROLE_NOTE_MAX, playerStatus, entityTypes, getPlayerAvatarSrc } from './playerMeta'
import PlayerAvatar from './PlayerAvatar'
import styles from './PlayersSection.module.css'

// Ім'я персонажа не має ставати посиланням на однойменну локацію
const noLocations = []
const AVATAR_MAX_BYTES = 5 * 1024 * 1024

export default function PlayerDetails({
  player,
  worldId,
  locations,
  accent,
  canEdit,
  fields,
  onPatch,
  onAvatar,
  onDelete,
}) {
  const [linking, setLinking] = useState(false)
  const fileRef = useRef(null)
  const { notify } = useFeedback()
  const { openLocation } = useLocationViewer()
  const status = player.status || 'alive'
  const [dot, label] = playerStatus[status] || playerStatus.alive
  const home = locations.find((l) => l.id === player.home_location)

  const avatar = (
    <PlayerAvatar
      src={getPlayerAvatarSrc(player)}
      name={player.nickname}
      size="lg"
      dead={status === 'dead'}
    />
  )

  const pickAvatar = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) notify('Потрібен файл зображення')
    else if (file.size > AVATAR_MAX_BYTES) notify('Файл занадто великий (макс. 5 МБ)')
    else onAvatar(file)
  }

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={ui.head}>
        {canEdit ? (
          <button
            type="button"
            className={styles.avatarBtn}
            aria-label={player.avatar ? 'Замінити фото' : 'Додати фото'}
            title={player.avatar ? 'Замінити фото' : 'Додати фото'}
            onClick={() => fileRef.current?.click()}
          >
            {avatar}
            <span className={styles.avatarHint}>
              <AddPhotoIcon fontSize="small" />
            </span>
          </button>
        ) : (
          avatar
        )}
        <div>
          <p className={ui.kicker}>{entityTypes[player.entity_type] || entityTypes.player}</p>
          <h3 className={ui.title}>
            <InlineTitle
              label="Нікнейм персонажа"
              value={player.nickname}
              locations={noLocations}
              maxLength={100}
              onSave={canEdit && ((nickname) => onPatch({ nickname }))}
            />
          </h3>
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

      <InlineText
        label="Роль персонажа"
        value={player.role_note}
        worldId={worldId}
        locations={locations}
        placeholder="Роль у світі…"
        maxLength={ROLE_NOTE_MAX}
        onSave={canEdit && ((role_note) => onPatch({ role_note }))}
      />
      <InlineText
        label="Біографія персонажа"
        value={player.bio}
        worldId={worldId}
        locations={locations}
        placeholder="Біографія…"
        minHeight={72}
        onSave={canEdit && ((bio) => onPatch({ bio }))}
      />

      <RelationshipList
        worldId={worldId}
        sourceType="player"
        sourceId={player.id}
        accent={accent}
        canEdit={canEdit}
        adding={linking}
        onAddingChange={setLinking}
      />

      {canEdit && (
        <ItemFooter
          fields={fields}
          onLink={() => setLinking(true)}
          menu={[
            {
              label: player.avatar ? 'Замінити фото' : 'Додати фото',
              icon: <AddPhotoIcon fontSize="small" />,
              onClick: () => fileRef.current?.click(),
            },
            ...(player.avatar
              ? [
                  {
                    label: 'Прибрати фото',
                    icon: <DeleteOutlinedIcon fontSize="small" />,
                    onClick: () => onAvatar(null),
                  },
                ]
              : []),
            {
              label: 'Видалити персонажа',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Обрати аватар"
            onChange={pickAvatar}
          />
        </ItemFooter>
      )}
    </div>
  )
}
