import { useState } from 'react'
import { Collapse } from '@mui/material'
import ClearIcon from '@mui/icons-material/Close'
import SearchIcon from '@mui/icons-material/Search'
import { PAGE_TYPES, SORT_OPTIONS } from './wikiSchemas'
import styles from './WikiSection.module.css'

export default function WikiToolbar({
  search,
  onSearchChange,
  sort,
  onSortChange,
  activeTypes,
  onToggleType,
  hasActiveFilters,
  onResetFilters,
}) {
  const [filtersOpen, setFiltersOpen] = useState(activeTypes.length > 0)

  return (
    <div className={styles.toolbar}>
      <div className={styles.toolbarRow}>
        <label className={styles.searchWrap}>
          <SearchIcon className={styles.searchIcon} aria-hidden="true" />
          <input
            type="text"
            className={styles.searchField}
            placeholder="Знайти у вікі"
            aria-label="Знайти у вікі"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className={styles.searchClearBtn}
              aria-label="Очистити пошук"
              onClick={() => onSearchChange('')}
            >
              <ClearIcon sx={{ fontSize: 18 }} />
            </button>
          )}
        </label>

        <button
          type="button"
          className={`${styles.filterToggleBtn} ${
            filtersOpen || activeTypes.length > 0 ? styles.filterToggleBtnActive : ''
          }`}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((v) => !v)}
        >
          Фільтри{activeTypes.length > 0 ? ` (${activeTypes.length})` : ''}
        </button>
      </div>

      <Collapse in={filtersOpen} unmountOnExit className={styles.filterCollapse}>
        <div className={styles.filterChips} role="group" aria-label="Сортування й типи сторінок">
          <select
            className={styles.sortSelect}
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Сортування сторінок"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {PAGE_TYPES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={activeTypes.includes(value)}
              className={`${styles.filterChip} ${
                activeTypes.includes(value) ? styles.filterChipActive : ''
              }`}
              onClick={() => onToggleType(value)}
            >
              {label}
            </button>
          ))}
          {hasActiveFilters && (
            <button type="button" className={styles.resetChip} onClick={onResetFilters}>
              Скинути
              <ClearIcon sx={{ fontSize: 15 }} />
            </button>
          )}
        </div>
      </Collapse>
    </div>
  )
}
