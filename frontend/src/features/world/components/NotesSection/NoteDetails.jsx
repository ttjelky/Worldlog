import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined'
import {
  PushPin as PushPinIcon,
  PushPinOutlined as PushPinOutlinedIcon,
} from '../../../../shared/components/PixelIcon/icons'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import RelationshipList from '../shared/RelationshipList'
import LocationBadgeText from '../shared/LocationBadgeText'
import MarkdownText from '../shared/MarkdownText'
import { ItemFooter } from '../shared/ItemActions'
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

  const copyAction = {
    label: 'Копіювати текст',
    icon: <ContentCopyIcon fontSize="small" />,
    onClick: copyContent,
  }

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={ui.head}>
        <div>
          {tags.length > 0 && <p className={ui.kicker}>{tags.join(', ')}</p>}
          <h3 className={ui.title}>
            {note.color && <span className={styles.colorMark} style={{ background: note.color }} />}
            <LocationBadgeText text={note.title} worldId={worldId} locations={locations} />
          </h3>
        </div>
      </div>
      {note.content ? (
        <MarkdownText
          text={note.content}
          worldId={worldId}
          locations={locations}
          className={styles.detailsContent}
        />
      ) : (
        <p className={ui.hint}>У цій нотатці ще немає тексту.</p>
      )}

      <RelationshipList
        worldId={worldId}
        sourceType="note"
        sourceId={note.id}
        accent={accent}
        canEdit={canEdit}
      />

      <ItemFooter
        onEdit={canEdit ? onEdit : undefined}
        menu={
          canEdit
            ? [
                {
                  label: note.is_pinned ? 'Відкріпити' : 'Закріпити',
                  icon: note.is_pinned ? (
                    <PushPinIcon fontSize="small" />
                  ) : (
                    <PushPinOutlinedIcon fontSize="small" />
                  ),
                  onClick: onTogglePin,
                },
                copyAction,
                {
                  label: 'Створити сторінку Вікі',
                  icon: <MenuBookOutlinedIcon fontSize="small" />,
                  onClick: onPromoteToWiki,
                  disabled: promoting,
                },
                {
                  label: 'Видалити нотатку',
                  icon: <DeleteOutlinedIcon fontSize="small" />,
                  onClick: onDelete,
                  danger: true,
                },
              ]
            : [copyAction]
        }
      />
    </div>
  )
}
