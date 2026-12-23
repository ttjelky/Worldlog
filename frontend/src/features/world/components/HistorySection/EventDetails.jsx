import { useRef } from 'react'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import AddPhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import { ItemFooter } from '../shared/ItemActions'
import RelationshipList from '../shared/RelationshipList'
import { dimensionLabel } from '../shared/locationData'
import LocationBadgeText from '../shared/LocationBadgeText'
import { ImportantMark } from './EventRow'
import { fmtHistoryDate, typeLabels } from './historyMeta'
import styles from './HistorySection.module.css'

export default function EventDetails({
  event: h,
  epochName,
  worldId,
  locations,
  accent,
  canEdit,
  photoBusy,
  onCopyCoords,
  onUploadPhoto,
  onDeletePhoto,
  onEdit,
  onDelete,
}) {
  const photoRef = useRef(null)
  const people = h.participants_list || []

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={ui.head}>
        <div>
          <p className={styles.kicker}>
            {typeLabels[h.event_type] || typeLabels.other}, {fmtHistoryDate(h.date)}
            {h.game_day != null && `, день ${h.game_day}`}
            {epochName && `, «${epochName}»`}
          </p>
          <h3 className={ui.title}>
            <LocationBadgeText text={h.title} worldId={worldId} locations={locations} />
            {h.is_important && <ImportantMark />}
          </h3>
        </div>
      </div>

      {h.image_url && <img className={styles.photo} src={h.image_url} alt={h.title} />}

      {h.coordinates && (
        <div className={ui.chips}>
          <button
            type="button"
            className={ui.chip}
            title="Скопіювати координати"
            onClick={() => onCopyCoords(h.coordinates)}
          >
            {h.coordinates.x} {h.coordinates.y} {h.coordinates.z}
            <ContentCopyIcon sx={{ fontSize: 14 }} />
          </button>
          {h.dimension && h.dimension !== 'overworld' && (
            <span className={ui.chip}>{dimensionLabel(h.dimension)}</span>
          )}
        </div>
      )}

      {h.description && (
        <p className={ui.text}>
          <LocationBadgeText text={h.description} worldId={worldId} locations={locations} />
        </p>
      )}

      {people.length > 0 && <p className={ui.hint}>Учасники: {people.join(', ')}</p>}

      <RelationshipList
        worldId={worldId}
        sourceType="event"
        sourceId={h.id}
        accent={accent}
        canEdit={canEdit}
      />

      {canEdit && (
        <ItemFooter
          onEdit={onEdit}
          menu={[
            {
              label: photoBusy ? 'Завантаження…' : h.image_url ? 'Замінити фото' : 'Додати фото',
              icon: <AddPhotoIcon fontSize="small" />,
              onClick: () => photoRef.current?.click(),
              disabled: photoBusy,
            },
            ...(h.image_url
              ? [
                  {
                    label: 'Видалити фото',
                    icon: <DeleteOutlinedIcon fontSize="small" />,
                    onClick: onDeletePhoto,
                    disabled: photoBusy,
                  },
                ]
              : []),
            {
              label: 'Видалити подію',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        >
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Фото події"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onUploadPhoto(file)
              e.target.value = ''
            }}
          />
        </ItemFooter>
      )}
    </div>
  )
}
