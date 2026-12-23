import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import { ItemFooter } from '../shared/ItemActions'
import RelationshipList from '../shared/RelationshipList'
import LocationBadgeText from '../shared/LocationBadgeText'
import styles from './IdeasSection.module.css'
import { ideaStatus } from './ideaMeta'

export function VoteButton({ idea, onToggle }) {
  const voted = Boolean(idea.voted_by_me)
  const label = voted ? 'Прибрати голос' : 'Голосувати за ідею'
  return (
    <button
      type="button"
      className={styles.voteBtn}
      aria-pressed={voted}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <ArrowUpwardIcon sx={{ fontSize: 16 }} />
      {idea.votes ?? 0}
    </button>
  )
}

export default function IdeaDetails({
  idea,
  worldId,
  locations,
  accent,
  canEdit,
  onToggleVote,
  onSetStatus,
  convertArmed,
  convertBusy,
  onConvert,
  onEdit,
  onDelete,
}) {
  const status = idea.status || 'open'
  const statusActions = [
    ['accepted', 'Прийняти ідею', CheckIcon],
    ['rejected', 'Відхилити ідею', CloseIcon],
    ['open', 'Повернути до обговорення', ArrowUpwardIcon],
  ]
    .filter(([value]) => value !== status)
    .map(([value, label, Icon]) => ({
      label,
      icon: <Icon fontSize="small" />,
      onClick: () => onSetStatus(value),
    }))

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={ui.head}>
        <VoteButton idea={idea} onToggle={onToggleVote} />
        <div>
          <p className={ui.kicker}>{ideaStatus[status][1]}</p>
          <h3 className={ui.title}>
            <LocationBadgeText text={idea.title} worldId={worldId} locations={locations} />
          </h3>
        </div>
      </div>

      {idea.content && (
        <p className={ui.text}>
          <LocationBadgeText text={idea.content} worldId={worldId} locations={locations} />
        </p>
      )}

      <RelationshipList
        worldId={worldId}
        sourceType="idea"
        sourceId={idea.id}
        accent={accent}
        canEdit={canEdit}
      />

      {canEdit && (
        <ItemFooter
          onEdit={onEdit}
          menu={[
            ...statusActions,
            {
              label: 'Видалити ідею',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        >
          {status !== 'rejected' && (
            <button
              type="button"
              className={ui.quiet}
              disabled={convertBusy}
              title="Перетворити ідею на проєкт"
              onClick={onConvert}
            >
              <FolderOutlinedIcon fontSize="small" />
              {convertBusy ? 'Створюємо…' : convertArmed ? 'Точно в проєкт?' : 'У проєкт'}
            </button>
          )}
        </ItemFooter>
      )}
    </div>
  )
}
