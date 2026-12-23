import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import WikiToolbar from './WikiToolbar'
import { PAGE_TYPE_LABELS } from './wikiSchemas'
import styles from './WikiSection.module.css'

/**
 * Ліва титульна сторінка (Стор. 1 — точно як "Books and You / by mortuusars" на референсі).
 */
export function WikiBookCoverPage({
  world,
  totalPages,
  canEdit,
  onCreateNew,
  search,
  onSearchChange,
  sort,
  onSortChange,
  activeTypes,
  onToggleType,
  hasActiveFilters,
  onResetFilters,
}) {
  const worldName = world?.name || 'Вікі світу'
  const ownerName = world?.owner_display_name || world?.owner_username

  return (
    <div className={styles.coverPage}>
      <div className={styles.coverTitleBlock}>
        <h2 className={styles.coverTitle}>{worldName}</h2>
        <p className={styles.coverSubtitle}>
          {ownerName ? `від ${ownerName}` : 'Книга Вікі світу'}
        </p>
        {canEdit && (
          <button type="button" className={styles.coverWriteBtn} onClick={onCreateNew}>
            <EditOutlinedIcon sx={{ fontSize: 18 }} />
            Нова сторінка
          </button>
        )}
      </div>

      {totalPages > 0 && (
        <div className={styles.coverTools}>
          <WikiToolbar
            search={search}
            onSearchChange={onSearchChange}
            sort={sort}
            onSortChange={onSortChange}
            activeTypes={activeTypes}
            onToggleType={onToggleType}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={onResetFilters}
          />
        </div>
      )}
    </div>
  )
}

/**
 * Права сторінка змісту (Стор. 2 — "Зміст:" із крапковими відточіями й номерами, 1-в-1 з референсу).
 */
export function WikiBookTocPage({
  pages,
  totalCount,
  isLoading = false,
  isError = false,
  onRetry = null,
  tocPageIndex,
  totalTocPages,
  pageNumberOffset,
  canEdit,
  hasActiveFilters,
  onOpenPage,
  onResetFilters,
}) {
  return (
    <div className={styles.tocPage}>
      <div className={styles.tocHeader}>
        <h3 className={styles.tocHeading}>Зміст:</h3>
        {totalTocPages > 1 && (
          <span className={styles.tocRange}>
            ({tocPageIndex + 1}/{totalTocPages})
          </span>
        )}
      </div>

      {isLoading ? (
        <div className={styles.bookEmpty} role="status">
          <p className={styles.bookEmptyText}>Гортаємо сторінки…</p>
        </div>
      ) : isError ? (
        <div className={styles.bookEmpty} role="alert">
          <p className={styles.bookEmptyText}>Не вдалося завантажити сторінки Вікі.</p>
          {onRetry && (
            <button type="button" className={styles.bookLinkBtn} onClick={onRetry}>
              Спробувати ще раз
            </button>
          )}
        </div>
      ) : pages.length === 0 ? (
        <div className={styles.bookEmpty}>
          <p className={styles.bookEmptyText}>
            {totalCount === 0
              ? canEdit
                ? 'Книга ще порожня. Натисни «Нова сторінка» ліворуч, щоб зробити перший запис.'
                : 'У цій книзі поки немає жодного запису.'
              : 'За цим запитом сторінок не знайдено.'}
          </p>
          {totalCount > 0 && hasActiveFilters && (
            <button type="button" className={styles.bookLinkBtn} onClick={onResetFilters}>
              Скинути пошук і фільтри
            </button>
          )}
        </div>
      ) : (
        <ol className={styles.tocList}>
          {pages.map((page, idx) => {
            const displayPageNum = pageNumberOffset + idx * 2
            return (
              <li key={page.id} className={styles.tocItem}>
                <button
                  type="button"
                  className={styles.tocEntryBtn}
                  onClick={() => onOpenPage(page)}
                  aria-label={`Відкрити сторінку «${page.title}»`}
                  title={`${page.title} (${PAGE_TYPE_LABELS[page.page_type] || page.page_type})`}
                >
                  <span className={styles.tocEntryText}>{page.title}</span>
                  <span className={styles.tocDots} aria-hidden="true" />
                  <span className={styles.tocPageNum}>{displayPageNum}</span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
