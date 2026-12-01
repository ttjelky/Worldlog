import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { ArrowBack as ArrowBackIcon, Description as DescriptionIcon } from '../../../../shared/components/PixelIcon/icons'
import RelationshipList from '../shared/RelationshipList'
import MarkdownText from '../shared/MarkdownText'
import { useLocations } from '../shared/locationData'
import {
  formatWikiDate,
  INFOBOX_SCHEMAS,
  PAGE_TYPE_ICONS,
  PAGE_TYPE_LABELS,
  renderWikiContent,
  STATUS_COLORS,
  STATUS_OPTIONS,
  WikiTypeIcon,
} from './wikiSchemas'
import styles from './WikiSection.module.css'

export default function WikiPageDetail({
  page,
  worldId,
  canEdit,
  titleIndex,
  nestedChildren,
  referencedBy,
  onBack,
  onEdit,
  onDelete,
  onOpenPage,
  onCreateMissing,
}) {
  const TypeIcon = PAGE_TYPE_ICONS[page.page_type] || DescriptionIcon
  const { data: locations = [] } = useLocations(worldId)
  const inf = page.infobox || {}
  const infoboxEntries = (INFOBOX_SCHEMAS[page.page_type] || [])
    .map((field) => ({ field, value: inf[field.key] }))
    .filter(({ value }) => String(value || '').trim() !== '')
  const statusValue = inf.status
  const statusColor = STATUS_COLORS[statusValue]
  const tags = (page.tags || '').split(',').map((t) => t.trim()).filter(Boolean)

  const renderTitles = (text) =>
    String(text || '')
      .split(',')
      .filter(Boolean)
      .map((token, i) => {
        const t = token.trim()
        const target = titleIndex.get(t.toLowerCase())
        return (
          <span key={i}>
            {i > 0 && <span className={styles.tokenSep}>, </span>}
            {target ? (
              <span
                className={styles.pageDetailLink}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenPage(target)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    onOpenPage(target)
                  }
                }}
              >
                {t}
              </span>
            ) : (
              t
            )}
          </span>
        )
      })

  return (
    <div className={styles.pageDetail}>
      <button type="button" className={styles.backBtn} onClick={onBack}>
        <ArrowBackIcon sx={{ fontSize: 18 }} />
        Назад
      </button>
      {page.cover_image && (
        <div style={{ borderRadius: 16, overflow: 'hidden', marginBottom: 14, maxHeight: 240 }}>
          <img
            src={page.cover_image}
            alt={page.title}
            style={{ width: '100%', height: 220, objectFit: 'cover', display: 'block' }}
          />
        </div>
      )}
      <div className={styles.pageDetailHeader}>
        <div className={styles.pageDetailHeadline}>
          <span className={styles.pageDetailEmoji}>
            <WikiTypeIcon type={page.page_type} fontSize={46} />
          </span>
          <div>
            <h3 className={styles.pageDetailTitle}>{page.title}</h3>
            <div className={styles.pageDetailMeta}>
              <span className={styles.pageDetailTypeChip}>
                <TypeIcon sx={{ fontSize: 14 }} />
                {PAGE_TYPE_LABELS[page.page_type] || page.page_type}
              </span>
              {statusColor && (
                <span
                  className={styles.statusBadge}
                  style={{ backgroundColor: `${statusColor}30`, color: 'var(--card-ink)' }}
                >
                  {STATUS_OPTIONS[statusValue]}
                </span>
              )}
              {page.world_date && (
                <span className={styles.pageDetailDate}>📅 {page.world_date}</span>
              )}
              {page.updated_at && formatWikiDate(page.updated_at) && (
                <span className={styles.pageDetailDates}>
                  Оновлено: {formatWikiDate(page.updated_at)}
                </span>
              )}
            </div>
          </div>
        </div>
        {canEdit && (
          <div className={styles.pageDetailActions}>
            <IconButton aria-label="Редагувати" onClick={() => onEdit(page)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton aria-label="Видалити" onClick={() => onDelete(page)}>
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </div>
        )}
      </div>

      {infoboxEntries.length > 0 && (
        <div className={styles.infobox}>
          {infoboxEntries.map(({ field, value }) => (
            <div key={field.key} className={styles.infoboxRow}>
              <span className={styles.infoboxLabel}>{field.label}</span>
              <span className={styles.infoboxValue}>
                {field.options ? field.options[value] || value : renderTitles(value)}
              </span>
            </div>
          ))}
        </div>
      )}

      {tags.length > 0 && (
        <div className={styles.tagRow}>
          {tags.map((t, i) => (
            <span key={i} className={styles.tag}>
              #{t}
            </span>
          ))}
        </div>
      )}

      {page.content && (
        <MarkdownText
          text={page.content}
          worldId={worldId}
          locations={locations}
          className={styles.pageDetailContent}
          renderText={(chunk) =>
            renderWikiContent(
              chunk,
              titleIndex,
              onOpenPage,
              canEdit ? onCreateMissing : undefined,
              { worldId, locations },
            )
          }
        />
      )}

      {nestedChildren.length > 0 && (
        <div className={styles.nestedBlock}>
          <h4 className={styles.nestedBlockTitle}>Вкладені сторінки</h4>
          <div className={styles.nestedLinks}>
            {nestedChildren.map(({ page: child, label }) => (
              <button
                key={`${child.id}-${label}`}
                type="button"
                className={styles.nestedLink}
                onClick={() => onOpenPage(child)}
              >
                <WikiTypeIcon type={child.page_type} fontSize={14} /> {child.title}
                <span className={styles.nestedLinkLabel}>— {label.toLowerCase()}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {referencedBy.length > 0 && (
        <div className={styles.nestedBlock}>
          <h4 className={styles.nestedBlockTitle}>Згадується у ({referencedBy.length})</h4>
          <div className={styles.nestedLinks}>
            {referencedBy.map((ref) => (
              <button
                key={ref.id}
                type="button"
                className={styles.nestedLink}
                onClick={() => onOpenPage(ref)}
              >
                <WikiTypeIcon type={ref.page_type} fontSize={14} /> {ref.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <RelationshipList
        worldId={worldId}
        sourceType="wiki_page"
        sourceId={page.id}
        canEdit={canEdit}
      />
    </div>
  )
}
