import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
  ArrowBack as ArrowBackIcon,
  Description as DescriptionIcon,
} from '../../../../shared/components/PixelIcon/icons'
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

/**
 * Ліва сторінка розвороту статті: навігація, заголовок, обкладинка, інфобокс, теги та зв'язки.
 */
export function WikiPageDetailLeft({
  page,
  worldId,
  canEdit,
  titleIndex,
  nestedChildren,
  referencedBy,
  backTargetTitle = null,
  positionLabel = null,
  onBack,
  onBackToToc = null,
  onEdit,
  onDelete,
  onOpenPage,
}) {
  const TypeIcon = PAGE_TYPE_ICONS[page.page_type] || DescriptionIcon
  const inf = page.infobox || {}
  const infoboxEntries = (INFOBOX_SCHEMAS[page.page_type] || [])
    .map((field) => ({ field, value: inf[field.key] }))
    .filter(({ value }) => String(value || '').trim() !== '')
  const statusValue = inf.status
  const statusColor = STATUS_COLORS[statusValue]
  const tags = (page.tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)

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
      <div className={styles.pageTopBar}>
        <div className={styles.pageNavGroup}>
          <button type="button" className={styles.backBtn} onClick={onBack}>
            <ArrowBackIcon sx={{ fontSize: 16 }} />
            {backTargetTitle || 'Зміст'}
          </button>
          {backTargetTitle && onBackToToc && (
            <button type="button" className={styles.tocQuickBtn} onClick={onBackToToc}>
              Зміст
            </button>
          )}
        </div>
        <div className={styles.pageDetailActions}>
          {positionLabel && (
            <span className={styles.pagePositionBadge} aria-label={`Стаття ${positionLabel}`}>
              {positionLabel}
            </span>
          )}
          {canEdit && (
            <>
              <button
                type="button"
                className={styles.bookIconBtn}
                aria-label="Редагувати"
                title="Редагувати сторінку"
                onClick={() => onEdit(page)}
              >
                <EditOutlinedIcon sx={{ fontSize: 18 }} />
              </button>
              <button
                type="button"
                className={`${styles.bookIconBtn} ${styles.bookIconBtnDanger}`}
                aria-label="Видалити"
                title="Видалити сторінку"
                onClick={() => onDelete(page)}
              >
                <DeleteOutlinedIcon sx={{ fontSize: 18 }} />
              </button>
            </>
          )}
        </div>
      </div>

      {page.cover_image && (
        <div className={styles.pageCoverFrame}>
          <img src={page.cover_image} alt={page.title} className={styles.pageCoverImg} />
        </div>
      )}

      <div className={styles.pageDetailHeadline}>
        <span className={styles.pageDetailEmoji}>
          <WikiTypeIcon type={page.page_type} fontSize={36} />
        </span>
        <div className={styles.pageDetailHeadingText}>
          <h3 className={styles.pageDetailTitle}>{page.title}</h3>
          <div className={styles.pageDetailMeta}>
            <span className={styles.pageDetailTypeChip}>
              <TypeIcon sx={{ fontSize: 13 }} />
              {PAGE_TYPE_LABELS[page.page_type] || page.page_type}
            </span>
            {statusColor && (
              <span
                className={styles.statusBadge}
                style={{ backgroundColor: `${statusColor}45` }}
              >
                {STATUS_OPTIONS[statusValue]}
              </span>
            )}
            {page.world_date && (
              <span className={styles.pageDetailDate}>{page.world_date}</span>
            )}
            {page.updated_at && formatWikiDate(page.updated_at) && (
              <span className={styles.pageDetailDates}>
                Оновлено: {formatWikiDate(page.updated_at)}
              </span>
            )}
          </div>
        </div>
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

      <div className={styles.relationshipsWrap}>
        <RelationshipList
          worldId={worldId}
          sourceType="wiki_page"
          sourceId={page.id}
          canEdit={canEdit}
        />
      </div>
    </div>
  )
}

/**
 * Права сторінка розвороту статті: основний Markdown-текст із [[посиланнями]] та @Локаціями.
 */
export function WikiPageDetailRight({
  page,
  worldId,
  canEdit,
  titleIndex,
  onOpenPage,
  onCreateMissing,
  onEdit,
}) {
  const { data: locations = [] } = useLocations(worldId)

  return (
    <div className={styles.pageBodyColumn}>
      {page.content ? (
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
      ) : (
        <div className={styles.bookEmpty}>
          <p className={styles.bookEmptyText}>Ця сторінка ще порожня…</p>
          {canEdit && (
            <button type="button" className={styles.bookLinkBtn} onClick={() => onEdit(page)}>
              ✎ Додати текст
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default WikiPageDetailLeft
