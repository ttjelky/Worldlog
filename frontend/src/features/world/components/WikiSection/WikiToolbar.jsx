import { IconButton, InputAdornment, MenuItem, TextField } from '@mui/material'
import { Clear as ClearIcon, Search as SearchIcon } from '../../../../shared/components/PixelIcon/icons'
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
  return (
    <div className={styles.toolbar}>
      <div className={styles.toolbarRow}>
        <TextField
          className={styles.searchInput}
          size="small"
          placeholder="Пошук у вікі…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="Очистити пошук"
                    onClick={() => onSearchChange('')}
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
        />
        <TextField
          className={styles.sortSelect}
          select
          size="small"
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
          aria-label="Сортування сторінок"
        >
          {SORT_OPTIONS.map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
      </div>
      <div className={styles.filterChips} role="group" aria-label="Фільтр за типом">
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
            Скинути ✕
          </button>
        )}
      </div>
    </div>
  )
}
