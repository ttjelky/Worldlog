import { Search as SearchIcon } from '../../../../shared/components/PixelIcon/icons'
import { locationCategories, locationDimensions } from '../shared/locationData'
import sharedStyles from '../shared/section.module.css'
import styles from './LocationsSection.module.css'

export default function LocationFilters({
  search,
  setSearch,
  dimFilter,
  setDimFilter,
  sortBy,
  setSortBy,
  catFilter,
  setCatFilter,
}) {
  return (
    <>
      <div className={sharedStyles.searchWrap}>
        <SearchIcon className={sharedStyles.searchIcon} aria-hidden="true" />
        <input
          type="search"
          className={sharedStyles.wideSearch}
          placeholder="Знайти локацію…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Пошук локації"
        />
      </div>
      <div className={styles.catChips} role="group" aria-label="Фільтр за виміром і сортування">
        {locationDimensions.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={dimFilter === value}
            className={`${styles.catChip} ${dimFilter === value ? styles.catChipActive : ''}`}
            onClick={() => setDimFilter(dimFilter === value ? null : value)}
          >
            {label}
          </button>
        ))}
        {[
          ['name', 'А–Я'],
          ['newest', 'Нові'],
          ['distance', 'Від 0, 0'],
        ].map(([val, label]) => (
          <button
            key={val}
            type="button"
            aria-pressed={sortBy === val}
            className={`${styles.catChip} ${sortBy === val ? styles.catChipActive : ''}`}
            onClick={() => setSortBy(val)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={styles.catChips} role="group" aria-label="Фільтр за категорією">
        {locationCategories.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={catFilter === value}
            className={`${styles.catChip} ${catFilter === value ? styles.catChipActive : ''}`}
            onClick={() => setCatFilter(catFilter === value ? null : value)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )
}
