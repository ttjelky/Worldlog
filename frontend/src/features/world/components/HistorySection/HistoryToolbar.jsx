import {
  Add as AddIcon,
  AutoAwesome as AutoAwesomeIcon,
  Dangerous as DangerousIcon,
  Flag as FlagIcon,
  MenuBook as MenuBookIcon,
  Search as SearchIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon,
} from '../../../../shared/components/PixelIcon/icons'
import sharedStyles from '../shared/section.module.css'
import { eventTypes, typeColors } from './historyMeta'
import styles from './HistorySection.module.css'

export default function HistoryToolbar({
  stats,
  eventsCount,
  filteredCount,
  epochFilter,
  onEpochFilterChange,
  sortDir,
  onToggleSort,
  importantOnly,
  onToggleImportant,
  onExport,
  canEdit,
  onNewEpoch,
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
}) {
  return (
    <div className={styles.toolbarWrap}>
      <div className={styles.statsGrid} aria-label="Статистика літопису">
        <div className={styles.statTile}>
          <span className={styles.statIconBox} aria-hidden="true">
            <AutoAwesomeIcon className={styles.statIcon} />
          </span>
          <div className={styles.statCopy}>
            <span className={styles.statValue}>{stats.total}</span>
            <span className={styles.statLabel}>подій</span>
          </div>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statIconBox} aria-hidden="true">
            <DangerousIcon className={styles.statIcon} />
          </span>
          <div className={styles.statCopy}>
            <span className={styles.statValue}>{stats.bosses}</span>
            <span className={styles.statLabel}>босів</span>
          </div>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statIconBox} aria-hidden="true">
            <FlagIcon className={styles.statIcon} />
          </span>
          <div className={styles.statCopy}>
            <span className={styles.statValue}>{stats.important}</span>
            <span className={styles.statLabel}>важливих</span>
          </div>
        </div>
        <div className={styles.statTile}>
          <span className={styles.statIconBox} aria-hidden="true">
            <MenuBookIcon className={styles.statIcon} />
          </span>
          <div className={styles.statCopy}>
            <span className={styles.statValue}>{stats.epochs}</span>
            <span className={styles.statLabel}>розділів</span>
          </div>
        </div>
      </div>

      <div className={styles.controlsBar}>
        <div className={styles.segmentGroup} role="group" aria-label="Фільтр розділів">
          <button
            type="button"
            aria-pressed={epochFilter === 'all'}
            onClick={() => onEpochFilterChange('all')}
            className={`${styles.segmentBtn} ${
              epochFilter === 'all' ? styles.segmentBtnActive : ''
            }`}
          >
            Усі розділи
          </button>
          <button
            type="button"
            aria-pressed={epochFilter === 'current'}
            onClick={() => onEpochFilterChange('current')}
            className={`${styles.segmentBtn} ${
              epochFilter === 'current' ? styles.segmentBtnActive : ''
            }`}
          >
            Поточний
          </button>
        </div>

        <div className={styles.controlActions}>
          <button
            type="button"
            onClick={onToggleSort}
            title="Порядок дат"
            aria-label={
              sortDir === 'asc'
                ? 'Спочатку давні, натисніть для зміни'
                : 'Спочатку нові, натисніть для зміни'
            }
            className={styles.controlPill}
          >
            {sortDir === 'asc' ? 'Давні ↑' : 'Нові ↓'}
          </button>
          <button
            type="button"
            aria-pressed={importantOnly}
            onClick={onToggleImportant}
            title="Тільки важливі події"
            className={`${styles.controlPill} ${
              importantOnly ? styles.controlPillActive : ''
            }`}
          >
            {importantOnly ? (
              <StarIcon className={styles.controlIcon} />
            ) : (
              <StarBorderIcon className={styles.controlIcon} />
            )}
            <span>Важливі</span>
          </button>
          {canEdit && onNewEpoch && (
            <button
              type="button"
              onClick={onNewEpoch}
              className={`${styles.controlPill} ${styles.controlPillAccent}`}
            >
              <AddIcon className={styles.controlIcon} />
              <span>Новий розділ</span>
            </button>
          )}
          {eventsCount > 0 && (
            <button
              type="button"
              onClick={onExport}
              title="Завантажити літопис у Markdown"
              className={styles.controlPill}
            >
              Експорт MD
            </button>
          )}
        </div>
      </div>

      <div className={styles.searchFilterRow}>
        <div className={`${sharedStyles.searchWrap} ${styles.rowSearch}`}>
          <SearchIcon className={sharedStyles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            className={sharedStyles.wideSearch}
            placeholder="Знайти подію…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Пошук події"
          />
        </div>
        <div className={styles.typeChips} role="group" aria-label="Фільтр за типом події">
          {eventTypes.map(([value, label]) => {
            const active = typeFilter === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                className={`${styles.typeChip} ${active ? styles.typeChipActive : ''}`}
                onClick={() => onTypeFilterChange(active ? null : value)}
              >
                <span
                  className={styles.typeChipDot}
                  style={{ background: active ? 'currentColor' : typeColors[value] }}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {filteredCount !== eventsCount && (
        <p className={styles.countNote}>
          Показано {filteredCount} з {eventsCount}
        </p>
      )}
    </div>
  )
}
