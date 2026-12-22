import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import ExpandableCard from '../shared/ExpandableCard'
import { useExpandableCard } from '../shared/expandableCardContext'
import RelationshipButton from '../shared/RelationshipButton'
import LocationBadgeText from '../shared/LocationBadgeText'
import IdeaDetails, { ConvertButton, StatusPill, VoteButton } from './IdeaDetails'
import IdeaEditor from './IdeaEditor'
import styles from './IdeasSection.module.css'

export function IdeaRow({
  idea: t,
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
  const { open } = useExpandableCard()
  const handleEdit = (e) => {
    e.stopPropagation()
    onEdit(t)
    open()
  }

  return (
    <div className={styles.ideaItem}>
      <div className={styles.ideaContent}>
        <div className={styles.ideaTitle}>
          <span className={styles.ideaTitleText}>
            <LocationBadgeText text={t.title} worldId={worldId} locations={locations} />
          </span>
        </div>
        {t.content && (
          <div className={styles.ideaDesc}>
            <LocationBadgeText text={t.content} worldId={worldId} locations={locations} small />
          </div>
        )}
        <div className={styles.ideaActions}>
          <VoteButton idea={t} voted={voted} onToggle={onToggleVote} small />
          {canEdit && t.status !== 'rejected' && (
            <ConvertButton idea={t} armed={convertArmed} busy={convertBusy} onClick={onConvert} />
          )}
          <StatusPill
            status={t.status || 'open'}
            canEdit={canEdit}
            onCycle={() => onCycleStatus(t)}
          />
        </div>
      </div>
      <div className={styles.rowActions}>
        <RelationshipButton
          worldId={worldId}
          sourceType="idea"
          sourceId={t.id}
          name={t.title}
          accent={accent}
          canEdit={canEdit}
        />
        {canEdit && (
          <>
            <IconButton size="small" aria-label="Редагувати ідею" onClick={handleEdit}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label="Видалити ідею"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(t)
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

export default function IdeaItemCard({
  idea,
  worldId,
  locations,
  accent,
  canEdit,
  isEditing,
  form,
  setForm,
  saving,
  voted,
  onToggleVote,
  convertArmed,
  convertBusy,
  onConvert,
  onCycleStatus,
  onEdit,
  onSave,
  onCancelEdit,
  onDelete,
  onDiscardEdit,
}) {
  return (
    <ExpandableCard
      clickOpens
      showExpandBtn={false}
      onClose={onDiscardEdit}
      expandedContent={({ close }) =>
        isEditing ? (
          <IdeaEditor
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={saving}
            isNew={false}
            onSave={onSave}
            onCancel={onCancelEdit}
          />
        ) : (
          <IdeaDetails
            idea={idea}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            voted={voted}
            onToggleVote={onToggleVote}
            convertArmed={convertArmed}
            convertBusy={convertBusy}
            onConvert={() => onConvert(idea, close)}
            onCycleStatus={onCycleStatus}
            onEdit={() => onEdit(idea)}
            onDelete={() => {
              onDelete(idea)
              close()
            }}
          />
        )
      }
    >
      <IdeaRow
        idea={idea}
        worldId={worldId}
        locations={locations}
        accent={accent}
        canEdit={canEdit}
        voted={voted}
        onToggleVote={onToggleVote}
        convertArmed={convertArmed}
        convertBusy={convertBusy}
        onConvert={(t) => onConvert(t)}
        onCycleStatus={onCycleStatus}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </ExpandableCard>
  )
}
