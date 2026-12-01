import { Button, IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Add as AddIcon, Flag as FlagIcon } from '../../../../shared/components/PixelIcon/icons'
import HistoryEventCard from './HistoryEventCard'
import { fmtHistoryDate, roman } from './historyMeta'
import { plural } from '../../../../shared/utils/plural'
import styles from './HistorySection.module.css'

export default function EpochBlock({
  epoch,
  events,
  index,
  worldId,
  locations,
  accent,
  canEdit,
  hasActiveFilters,
  deletingImage,
  onEditEpoch,
  onCloseEpoch,
  onDeleteEpoch,
  onAddEvent,
  onDeleteImage,
  onCopyCoords,
  onEditEvent,
  onDeleteEvent,
}) {
  const allImportant = events.every((e) => e.is_important)

  return (
    <div className={styles.epochBlock}>
      {epoch ? (
        <div className={styles.epochHeader}>
          <span className={styles.chapterKicker}>Розділ {roman(index + 1)}</span>
          <div className={styles.epochTopRow}>
            <div className={styles.epochTitleRow}>
              <span className={styles.epochName}>{epoch.name}</span>
            </div>
            <div className={styles.epochHeaderActions}>
              {canEdit && onEditEpoch && (
                <IconButton
                  size="small"
                  onClick={() => onEditEpoch(epoch)}
                  className={styles.epochDeleteBtn}
                  aria-label="Редагувати розділ"
                >
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
              )}
              {canEdit && epoch.is_active && (
                <Button
                  size="small"
                  variant="outlined"
                  className={styles.epochCloseBtn}
                  startIcon={<FlagIcon />}
                  onClick={() => onCloseEpoch(epoch)}
                >
                  Завершити розділ
                </Button>
              )}
              {canEdit && !epoch.is_active && !epoch.events_count && (
                <IconButton
                  size="small"
                  onClick={() => onDeleteEpoch(epoch)}
                  className={styles.epochDeleteBtn}
                  aria-label="Видалити розділ"
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              )}
            </div>
          </div>
          <div className={styles.epochMeta}>
            <span>
              {fmtHistoryDate(epoch.start_date)}
              {epoch.end_date ? ` — ${fmtHistoryDate(epoch.end_date)}` : ''}
            </span>
            <span>
              · {events.length} {plural(events.length, ['подія', 'події', 'подій'])}
            </span>
          </div>
          {epoch.description && <p className={styles.epochDesc}>{epoch.description}</p>}
        </div>
      ) : (
        <div className={styles.noneDivider} aria-hidden="true">
          <span>Поза розділами</span>
        </div>
      )}

      {epoch && events.length === 0 && !hasActiveFilters && (
        <div className={styles.epochEmptyState}>
          <p className={styles.epochEmptyText}>Поки що подій немає.</p>
          {canEdit && (
            <Button
              size="small"
              className={styles.epochEmptyBtn}
              startIcon={<AddIcon />}
              onClick={() => onAddEvent(epoch.id)}
            >
              Додати першу
            </Button>
          )}
        </div>
      )}

      {epoch && events.length === 0 && hasActiveFilters && (
        <p className={styles.epochEmptyText}>Немає подій за обраними фільтрами.</p>
      )}

      <div
        className={`${styles.epochTimeline} ${
          allImportant && events.length > 1 ? styles.timelineImportantGroup : ''
        }`}
      >
        {events.map((h, hi) => (
          <HistoryEventCard
            key={h.id}
            event={h}
            isLast={hi === events.length - 1}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            deletingImage={deletingImage}
            onDeleteImage={onDeleteImage}
            onCopyCoords={onCopyCoords}
            onEdit={onEditEvent}
            onDelete={onDeleteEvent}
          />
        ))}
      </div>
    </div>
  )
}
