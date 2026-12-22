import { IconButton } from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined'
import {
  PushPin as PushPinIcon,
  PushPinOutlined as PushPinOutlinedIcon,
} from '../../../../shared/components/PixelIcon/icons'
import sharedStyles from '../shared/section.module.css'
import RelationshipButton from '../shared/RelationshipButton'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import LocationBadgeText from '../shared/LocationBadgeText'
import MarkdownText from '../shared/MarkdownText'
import styles from './NotesSection.module.css'
import { parseTags } from './noteMeta'

export default function NoteDetails({
  note,
  worldId,
  locations,
  accent,
  canEdit,
  onEdit,
  onDelete,
  onTogglePin,
  onPromoteToWiki,
  promoting,
}) {
  const { notify } = useFeedback()
  const tags = parseTags(note.tags)

  const copyContent = () => {
    const text = note.content ? `${note.title}\n\n${note.content}` : note.title
    navigator.clipboard
      ?.writeText(text)
      .then(() => notify('Нотатку скопійовано'))
      .catch(() => notify('Не вдалося скопіювати'))
  }

  return (
    <div
      className={`${sharedStyles.card} ${styles.details}`}
      style={{
        '--accent': accent,
        borderLeft: note.color ? `4px solid ${note.color}` : undefined,
      }}
    >
      <div className={styles.detailsHead}>
        <h3 className={styles.detailsTitle}>
          <LocationBadgeText text={note.title} worldId={worldId} locations={locations} />
        </h3>
      </div>
      {tags.length > 0 && (
        <div className={styles.detailsTags}>
          {tags.map((tag) => (
            <span key={tag} className={styles.detailsTag}>
              {tag}
            </span>
          ))}
        </div>
      )}

      {note.content && (
        <MarkdownText
          text={note.content}
          worldId={worldId}
          locations={locations}
          className={styles.detailsContent}
        />
      )}

      <div className={styles.detailsFooter}>
        <div className={styles.actionBtns}>
          <IconButton
            className={styles.actionBtn}
            aria-label="Копіювати нотатку"
            title="Копіювати текст"
            onClick={copyContent}
          >
            <ContentCopyIcon fontSize="small" />
          </IconButton>
          <RelationshipButton
            worldId={worldId}
            sourceType="note"
            sourceId={note.id}
            name={note.title}
            accent={accent}
            canEdit={canEdit}
            className={styles.actionBtn}
          />
          {canEdit && (
            <>
              <IconButton
                className={styles.actionBtn}
                aria-label={note.is_pinned ? 'Відкріпити нотатку' : 'Закріпити нотатку'}
                title={note.is_pinned ? 'Відкріпити' : 'Закріпити'}
                onClick={onTogglePin}
              >
                {note.is_pinned ? (
                  <PushPinIcon fontSize="small" />
                ) : (
                  <PushPinOutlinedIcon fontSize="small" />
                )}
              </IconButton>
              <IconButton
                className={styles.actionBtn}
                aria-label="Створити сторінку Вікі"
                title="Перетворити на сторінку Вікі"
                disabled={promoting}
                onClick={onPromoteToWiki}
              >
                <MenuBookOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton
                className={styles.actionBtn}
                aria-label="Редагувати нотатку"
                onClick={onEdit}
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton
                className={styles.actionBtn}
                aria-label="Видалити нотатку"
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
