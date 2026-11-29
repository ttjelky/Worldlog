import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { IconButton } from '@mui/material'
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { STOCK_EVENT_IMAGES } from '../../../../shared/stockImages'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import ExpandableCard from '../shared/ExpandableCard'
import RelationshipButton from '../shared/RelationshipButton'
import LocationBadgeText from '../shared/LocationBadgeText'
import { dayParts, typeColors, typeIcons, typeLabels } from './historyMeta'
import styles from './HistorySection.module.css'

function CardPhotoAdd({ worldId, eventId, label = 'Додати фото' }) {
  const qc = useQueryClient()
  const ref = useRef(null)
  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: (file) => {
      const data = new FormData()
      data.append('image', file)
      return api.patch(`/worlds/${worldId}/history/${eventId}/`, data)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.history(worldId) }),
    onError: () => notify('Не вдалося завантажити фото'),
  })
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) mutation.mutate(file)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        className={styles.addPhotoBtn}
        onClick={() => ref.current?.click()}
      >
        <AddPhotoAlternateIcon className={styles.addPhotoIcon} />
        {label}
      </button>
    </>
  )
}

export default function HistoryEventCard({
  event: h,
  isLast,
  worldId,
  locations,
  accent,
  canEdit,
  deletingImage,
  onDeleteImage,
  onCopyCoords,
  onEdit,
  onDelete,
}) {
  const Icon = typeIcons[h.event_type] || MoreHorizIcon
  const color = typeColors[h.event_type] || typeColors.other
  const label = typeLabels[h.event_type] || typeLabels.other
  const { day, month } = dayParts(h.date)
  const people = h.participants_list || []

  return (
    <div className={`${styles.event} ${isLast ? styles.eventLast : ''}`}>
      <div className={styles.eventTrack}>
        <div
          className={`${styles.node} ${h.is_important ? styles.nodeImportant : ''}`}
          style={{ '--type-color': color }}
          title={label}
        >
          <Icon className={styles.nodeIcon} />
        </div>
        {!isLast && <div className={styles.rail} />}
      </div>
      <div className={styles.eventCardWrap}>
        <div className={`${styles.eventCard} ${h.is_important ? styles.eventCardImportant : ''}`}>
          <div className={styles.eventHeader}>
            <div className={styles.dateBlock}>
              <span className={styles.dateDay}>{day}</span>
              {month && <span className={styles.dateMonth}>{month}</span>}
              {h.game_day != null && (
                <span className={styles.dateGameDay}>День {h.game_day}</span>
              )}
            </div>
            <div className={styles.eventLeft}>
              {h.is_important && (
                <div className={styles.eventMeta}>
                  <span className={styles.importantPill}>важлива</span>
                </div>
              )}
              <div className={styles.eventTitle}>
                <LocationBadgeText text={h.title} worldId={worldId} locations={locations} />
              </div>
              {h.image_url ? (
                <ExpandableCard
                  clickOpens
                  showExpandBtn={false}
                  instant
                  modalClassName={styles.photoModal}
                  expandedContent={() => (
                    <img src={h.image_url} alt={h.title} className={styles.heroPhotoFull} />
                  )}
                >
                  <button
                    type="button"
                    className={styles.heroPhotoBtn}
                    aria-label={`Відкрити фото: ${h.title}`}
                  >
                    <img src={h.image_url} alt={h.title} className={styles.heroPhoto} />
                  </button>
                </ExpandableCard>
              ) : (
                <img
                  src={STOCK_EVENT_IMAGES[h.event_type] || STOCK_EVENT_IMAGES.other}
                  alt=""
                  className={styles.heroPhoto}
                  loading="lazy"
                  decoding="async"
                />
              )}
              {h.description && (
                <>
                  <div className={styles.rule} aria-hidden="true">
                    <span>❦</span>
                  </div>
                  <p className={styles.eventDesc}>
                    <LocationBadgeText
                      text={h.description}
                      worldId={worldId}
                      locations={locations}
                      small
                    />
                  </p>
                </>
              )}
              {(canEdit || h.coordinates || people.length > 0) && (
                <div className={styles.eventExtras}>
                  {canEdit && !h.image_url && (
                    <CardPhotoAdd worldId={worldId} eventId={h.id} label="Додати фото" />
                  )}
                  {canEdit && h.image_url && (
                    <>
                      <CardPhotoAdd worldId={worldId} eventId={h.id} label="Замінити" />
                      <IconButton
                        size="small"
                        aria-label="Видалити фото"
                        title="Видалити фото"
                        onClick={() => onDeleteImage(h.id)}
                        disabled={deletingImage}
                      >
                        <DeleteOutlinedIcon fontSize="small" />
                      </IconButton>
                    </>
                  )}
                  {h.coordinates && (
                    <button
                      type="button"
                      className={styles.coordsPill}
                      title="Копіювати координати"
                      onClick={() => onCopyCoords(h.coordinates)}
                    >
                      <LocationOnOutlinedIcon style={{ width: 14, height: 14 }} />
                      {h.coordinates.x} / {h.coordinates.y} / {h.coordinates.z} ⧉
                    </button>
                  )}
                  {people.map((p, i) => (
                    <span
                      key={`${p}-${i}`}
                      className={styles.coordsPill}
                      title={p}
                      style={{ cursor: 'default' }}
                    >
                      {p}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className={styles.rowActions}>
              <RelationshipButton
                worldId={worldId}
                sourceType="event"
                sourceId={h.id}
                name={h.title}
                accent={accent}
                canEdit={canEdit}
              />
              {canEdit && (
                <>
                  <IconButton
                    size="small"
                    aria-label="Редагувати подію"
                    onClick={() => onEdit(h)}
                  >
                    <EditOutlinedIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Видалити подію"
                    onClick={() => onDelete(h)}
                  >
                    <DeleteOutlinedIcon fontSize="small" />
                  </IconButton>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
