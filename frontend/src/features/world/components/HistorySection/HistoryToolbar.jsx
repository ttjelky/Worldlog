import { Button } from '@mui/material'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import DangerousIcon from '@mui/icons-material/Dangerous'
import FlagIcon from '@mui/icons-material/Flag'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import SearchIcon from '@mui/icons-material/Search'
import StarIcon from '@mui/icons-material/Star'
import StarBorderIcon from '@mui/icons-material/StarBorder'
import sharedStyles from '../shared/section.module.css'
import { eventTypes } from './historyMeta'
import styles from './HistorySection.module.css'

export default function HistoryToolbar({
  isFull,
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
  search,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
}) {
  return (
    <>
      <div className={styles.toolbar}>
        {isFull && (
          <div className={styles.statsRow}>
            <div className={styles.stat}>
              <AutoAwesomeIcon className={styles.statIcon} />
              <span className={styles.statValue}>{stats.total}</span>
              <span className={styles.statLabel}>подій</span>
            </div>
            <div className={styles.stat}>
              <DangerousIcon className={styles.statIcon} />
              <span className={styles.statValue}>{stats.bosses}</span>
              <span className={styles.statLabel}>босів</span>
            </div>
            <div className={styles.stat}>
              <FlagIcon className={styles.statIcon} />
              <span className={styles.statValue}>{stats.important}</span>
              <span className={styles.statLabel}>важливих</span>
            </div>
            <div className={styles.stat}>
              <MenuBookIcon className={styles.statIcon} />
              <span className={styles.statValue}>{stats.epochs}</span>
              <span className={styles.statLabel}>розділів</span>
            </div>
          </div>
        )}

        <div className={styles.filters} role="group" aria-label="Фільтр розділів">
          <Button
            size="small"
            variant={epochFilter === 'all' ? 'contained' : 'outlined'}
            aria-pressed={epochFilter === 'all'}
            onClick={() => onEpochFilterChange('all')}
            className={`${styles.epochFilterButton} ${
              epochFilter === 'all' ? styles.epochFilterButtonActive : ''
            }`}
          >
            Усі розділи
          </Button>
          <Button
            size="small"
            variant={epochFilter === 'current' ? 'contained' : 'outlined'}
            aria-pressed={epochFilter === 'current'}
            onClick={() => onEpochFilterChange('current')}
            className={`${styles.epochFilterButton} ${
              epochFilter === 'current' ? styles.epochFilterButtonActive : ''
            }`}
          >
            Поточний розділ
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={onToggleSort}
            title="Порядок дат"
            aria-label={
              sortDir === 'asc'
                ? 'Спочатку давні, натисніть для зміни'
                : 'Спочатку нові, натисніть для зміни'
            }
            className={styles.epochFilterButton}
          >
            {sortDir === 'asc' ? 'Давні ↑' : 'Нові ↓'}
          </Button>
          <Button
            size="small"
            variant={importantOnly ? 'contained' : 'outlined'}
            aria-pressed={importantOnly}
            onClick={onToggleImportant}
            title="Тільки важливі події"
            startIcon={importantOnly ? <StarIcon /> : <StarBorderIcon />}
            className={`${styles.epochFilterButton} ${
              importantOnly ? styles.epochFilterButtonActive : ''
            }`}
          >
            Важливі
          </Button>
          {eventsCount > 0 && (
            <Button
              size="small"
              variant="outlined"
              onClick={onExport}
              title="Завантажити видимі події як JSON"
              className={styles.epochFilterButton}
            >
              Експорт
            </Button>
          )}
        </div>
      </div>

      {filteredCount !== eventsCount && (
        <p className={styles.countNote}>
          Показано {filteredCount} з {eventsCount}
        </p>
      )}

      {isFull && (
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
            {eventTypes.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={typeFilter === value}
                className={`${styles.typeChip} ${typeFilter === value ? styles.typeChipActive : ''}`}
                onClick={() => onTypeFilterChange(typeFilter === value ? null : value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
