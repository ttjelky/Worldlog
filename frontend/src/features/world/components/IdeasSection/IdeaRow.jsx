import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { BoardRow } from '../shared/ItemsView'
import { RowActions } from '../shared/ItemActions'
import LocationBadgeText from '../shared/LocationBadgeText'
import ui from '../shared/window.module.css'
import { VoteButton } from './IdeaDetails'
import { ideaStatus } from './ideaMeta'

export default function IdeaRow({
  idea: t,
  worldId,
  locations,
  canEdit,
  onOpen,
  onToggleVote,
  onEdit,
  onDelete,
}) {
  const [color, label] = ideaStatus[t.status] || ideaStatus.open
  return (
    <BoardRow data-motion-id={t.id} label={t.title} onOpen={onOpen}>
      <VoteButton idea={t} onToggle={onToggleVote} />
      <div className={ui.boardBody}>
        <div className={ui.boardTitle}>
          <LocationBadgeText text={t.title} worldId={worldId} locations={locations} />
        </div>
        {t.content && (
          <div className={ui.boardText}>
            <LocationBadgeText text={t.content} worldId={worldId} locations={locations} small />
          </div>
        )}
      </div>
      {t.status && t.status !== 'open' && (
        <span className={ui.badge}>
          <span className={ui.dot} style={{ background: color }} />
          {label}
        </span>
      )}
      {canEdit && (
        <RowActions
          actions={[
            {
              label: 'Редагувати ідею',
              icon: <EditOutlinedIcon fontSize="small" />,
              onClick: onEdit,
            },
            {
              label: 'Видалити ідею',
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
