import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
  PushPin as PushPinIcon,
  PushPinOutlined as PushPinOutlinedIcon,
} from '../../../../shared/components/PixelIcon/icons'
import { useExpandableCard } from '../shared/expandableCardContext'
import RelationshipButton from '../shared/RelationshipButton'
import LocationBadgeText from '../shared/LocationBadgeText'
import styles from './NotesSection.module.css'
import { parseTags } from './noteMeta'

// Згорнутий рядок нотатки. Редагування відкриває модалку
// цієї ж нотатки одразу в режимі редагування.
export default function NoteRow({
  note,
  worldId,
  locations,
  accent,
  canEdit,
  onEdit,
  onDelete,
  onTogglePin,
}) {
  const { open } = useExpandableCard()
  const handleEdit = (e) => {
    e.stopPropagation()
    onEdit(note)
    open()
  }

  return (
    <div
      className={styles.noteItem}
      style={note.color ? { borderLeft: `4px solid ${note.color}` } : undefined}
    >
      <div className={styles.noteContent}>
        <div className={styles.noteTitle}>
          {note.is_pinned && (
            <span title="Закріплено" className={styles.pinnedMark}>
              <PushPinIcon fontSize="inherit" />
            </span>
          )}
          <LocationBadgeText text={note.title} worldId={worldId} locations={locations} />
        </div>
        {note.content && (
          <div className={styles.noteDesc}>
            <LocationBadgeText text={note.content} worldId={worldId} locations={locations} small />
          </div>
        )}
        {note.tags && (
          <div className={styles.noteTags}>
            {parseTags(note.tags).map((tag) => (
              <span key={tag} className={styles.noteTag}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className={styles.rowActions}>
        <RelationshipButton
          worldId={worldId}
          sourceType="note"
          sourceId={note.id}
          name={note.title}
          accent={accent}
          canEdit={canEdit}
        />
        {canEdit && (
          <>
            <IconButton
              size="small"
              aria-label={note.is_pinned ? 'Відкріпити нотатку' : 'Закріпити нотатку'}
              title={note.is_pinned ? 'Відкріпити' : 'Закріпити'}
              onClick={(e) => {
                e.stopPropagation()
                onTogglePin(note)
              }}
            >
              {note.is_pinned ? (
                <PushPinIcon fontSize="small" />
              ) : (
                <PushPinOutlinedIcon fontSize="small" />
              )}
            </IconButton>
            <IconButton size="small" aria-label="Редагувати нотатку" onClick={handleEdit}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label="Видалити нотатку"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(note)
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
