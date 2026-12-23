import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import PushPinIcon from '@mui/icons-material/PushPin'
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined'
import { BoardRow } from '../shared/ItemsView'
import { RowActions } from '../shared/ItemActions'
import LocationBadgeText from '../shared/LocationBadgeText'
import ui from '../shared/window.module.css'
import styles from './NotesSection.module.css'

export default function NoteRow({
  note,
  worldId,
  locations,
  canEdit,
  onOpen,
  onEdit,
  onDelete,
  onTogglePin,
}) {
  return (
    <BoardRow data-motion-id={note.id} label={note.title} onOpen={onOpen}>
      <div className={ui.boardBody}>
        <div className={ui.boardTitle}>
          {note.color && <span className={styles.colorMark} style={{ background: note.color }} />}
          {note.is_pinned && (
            <span title="Закріплено" className={styles.pinnedMark}>
              <PushPinIcon fontSize="inherit" />
            </span>
          )}
          <LocationBadgeText text={note.title} worldId={worldId} locations={locations} />
        </div>
        {note.content && (
          <div className={ui.boardText}>
            <LocationBadgeText text={note.content} worldId={worldId} locations={locations} small />
          </div>
        )}
      </div>
      {canEdit && (
        <RowActions
          actions={[
            {
              label: note.is_pinned ? 'Відкріпити нотатку' : 'Закріпити нотатку',
              icon: note.is_pinned ? (
                <PushPinIcon fontSize="small" />
              ) : (
                <PushPinOutlinedIcon fontSize="small" />
              ),
              onClick: onTogglePin,
            },
            {
              label: 'Редагувати нотатку',
              icon: <EditOutlinedIcon fontSize="small" />,
              onClick: onEdit,
            },
            {
              label: 'Видалити нотатку',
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
