import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { BoardRow } from '../shared/ItemsView'
import { RowActions } from '../shared/ItemActions'
import ui from '../shared/window.module.css'
import { playerStatus, playerSummary, getPlayerAvatarSrc } from './playerMeta'
import PlayerAvatar from './PlayerAvatar'

export function StatusBadge({ status }) {
  if (!status || status === 'alive') return null
  const [dot, label] = playerStatus[status] || playerStatus.alive
  return (
    <span className={ui.badge}>
      <span className={ui.dot} style={{ background: dot }} />
      {label}
    </span>
  )
}

export default function PlayerRow({ player: p, canEdit, onOpen, onEdit, onDelete }) {
  return (
    <BoardRow data-motion-id={p.id} label={p.nickname} onOpen={onOpen}>
      <PlayerAvatar src={getPlayerAvatarSrc(p)} name={p.nickname} dead={p.status === 'dead'} />
      <div className={ui.boardBody}>
        <div className={ui.boardTitle}>{p.nickname}</div>
        <div className={ui.boardText}>{playerSummary(p)}</div>
      </div>
      <StatusBadge status={p.status} />
      {canEdit && (
        <RowActions
          actions={[
            {
              label: 'Редагувати персонажа',
              icon: <EditOutlinedIcon fontSize="small" />,
              onClick: onEdit,
            },
            {
              label: 'Видалити персонажа',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        />
      )}
    </BoardRow>
  )
}
