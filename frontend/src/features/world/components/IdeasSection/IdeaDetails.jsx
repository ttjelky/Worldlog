import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { ArrowUpward as ArrowUpwardIcon, AutoAwesome as AutoAwesomeIcon } from '../../../../shared/components/PixelIcon/icons'
import sharedStyles from '../shared/section.module.css'
import RelationshipButton from '../shared/RelationshipButton'
import LocationBadgeText from '../shared/LocationBadgeText'
import styles from './IdeasSection.module.css'

export const ideaStatus = {
  open: ['#7DD3FC', 'Відкрита'],
  accepted: ['#8FE3A0', 'Прийнята'],
  rejected: ['#FF8A80', 'Відхилена'],
}

export const statusOrder = ['open', 'accepted', 'rejected']
export const emptyIdea = { title: '', content: '', status: 'open' }
export const cleanIdeaTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()

export function StatusPill({ status, canEdit, onCycle, large }) {
  const [dot, label] = ideaStatus[status] || ideaStatus.open
  const style = { background: `${dot}33`, color: dot }
  const className = large ? styles.detailsStatus : styles.rowStatus
  const dotClass = large ? styles.statusDotLg : styles.statusDotSm
  if (!canEdit) {
    return (
      <span className={className} style={style}>
        <span className={dotClass} style={{ background: dot }} />
        {label}
      </span>
    )
  }
  return (
    <button
      type="button"
      className={className}
      style={style}
      title={`Статус: ${label}. Натисни, щоб змінити`}
      aria-label={`Статус: ${label}. Натисни, щоб змінити`}
      onClick={(e) => {
        e.stopPropagation()
        onCycle()
      }}
    >
      <span className={dotClass} style={{ background: dot }} />
      {label}
    </button>
  )
}

export function VoteButton({ idea, voted, onToggle, small }) {
  return (
    <button
      type="button"
      className={`${styles.voteBtn} ${voted ? styles.voteActive : ''} ${
        small ? styles.voteSmall : ''
      }`}
      aria-pressed={voted}
      aria-label={voted ? 'Прибрати голос' : 'Голосувати за ідею'}
      title={voted ? 'Прибрати голос' : 'Голосувати за ідею'}
      onClick={(e) => {
        e.stopPropagation()
        onToggle(idea)
      }}
    >
      <ArrowUpwardIcon sx={{ fontSize: 14 }} />
      {idea.votes ?? 0}
    </button>
  )
}

export function ConvertButton({ idea, armed, busy, onClick }) {
  return (
    <button
      type="button"
      className={`${styles.convertBtn} ${armed ? styles.convertArmed : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        onClick(idea)
      }}
      disabled={busy}
      title="Перетворити ідею на проєкт"
    >
      <AutoAwesomeIcon sx={{ fontSize: 14, mr: 0.5 }} />
      {busy ? 'Перетворення…' : armed ? 'Точно перетворити?' : 'Перетворити на проєкт'}
    </button>
  )
}

export default function IdeaDetails({
  idea,
  worldId,
  locations,
  accent,
  canEdit,
  voted,
  onToggleVote,
  convertArmed,
  convertBusy,
  onConvert,
  onCycleStatus,
  onEdit,
  onDelete,
}) {
  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <div className={styles.detailsHead}>
        <h3 className={styles.detailsTitle}>
          <LocationBadgeText text={idea.title} worldId={worldId} locations={locations} />
        </h3>
      </div>

      {idea.content && (
        <p className={styles.detailsContent}>
          <LocationBadgeText text={idea.content} worldId={worldId} locations={locations} small />
        </p>
      )}

      <div className={styles.detailsActions}>
        <VoteButton idea={idea} voted={voted} onToggle={onToggleVote} />
        {canEdit && idea.status !== 'rejected' && (
          <ConvertButton idea={idea} armed={convertArmed} busy={convertBusy} onClick={onConvert} />
        )}
        <StatusPill
          status={idea.status || 'open'}
          canEdit={canEdit}
          onCycle={() => onCycleStatus(idea)}
          large
        />
      </div>

      <div className={styles.detailsFooter}>
        <div className={styles.actionBtns}>
          <RelationshipButton
            worldId={worldId}
            sourceType="idea"
            sourceId={idea.id}
            name={idea.title}
            accent={accent}
            canEdit={canEdit}
            className={styles.actionBtn}
          />
          {canEdit && (
            <>
              <IconButton className={styles.actionBtn} aria-label="Редагувати ідею" onClick={onEdit}>
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton className={styles.actionBtn} aria-label="Видалити ідею" onClick={onDelete}>
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
