import { useRef, useState } from 'react'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import AddPhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import { ItemFooter } from '../shared/ItemActions'
import RelationshipList from '../shared/RelationshipList'
import { dimensionLabel } from '../shared/locationData'
import { InlineText, InlineTitle } from '../shared/InlineEdit'
import { ImportantMark } from './EventRow'
import { TITLE_MAX, fmtHistoryDate, typeLabels } from './historyMeta'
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
  fields,
  onPatch,
  onDelete,
}) {
  const [linking, setLinking] = useState(false)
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
          <div className={ui.titleLine}>
            {h.is_important && <ImportantMark />}
            <h3 className={ui.title}>
              <InlineTitle
                label="Заголовок події"
                value={h.title}
                worldId={worldId}
                locations={locations}
                maxLength={TITLE_MAX}
                onSave={canEdit && ((title) => onPatch({ title }))}
              />
            </h3>
          </div>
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

      <InlineText
        label="Опис події"
        value={h.description}
        worldId={worldId}
        locations={locations}
        placeholder="Що сталося…"
        minHeight={48}
        onSave={canEdit && ((description) => onPatch({ description }))}
      />

      {people.length > 0 && <p className={ui.hint}>Учасники: {people.join(', ')}</p>}

      <RelationshipList
        worldId={worldId}
        sourceType="event"
        sourceId={h.id}
        accent={accent}
        canEdit={canEdit}
        adding={linking}
        onAddingChange={setLinking}
      />

      {canEdit && (
        <ItemFooter
          fields={fields}
          onLink={() => setLinking(true)}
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
