import { Children, useState } from 'react'
import TuneIcon from '@mui/icons-material/Tune'
import { Search as SearchIcon } from '../../../../shared/components/PixelIcon/icons'
import styles from './window.module.css'

// Пошук завжди на виду. Один фільтр стоїть поруч, кілька сховані за кнопкою;
// active — скільки з них зараз звужують список.
export default function FilterBar({ search, onSearch, placeholder, active = 0, children }) {
  const [open, setOpen] = useState(false)
  const collapsible = Children.toArray(children).length > 1
  return (
    <div className={styles.filters} role="search">
      <div className={styles.search}>
        <SearchIcon fontSize="small" aria-hidden="true" />
        <input
          type="search"
          className={styles.input}
          placeholder={placeholder}
          aria-label={placeholder}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
      </div>
      {collapsible ? (
        <>
          <button
            type="button"
            className={`${styles.quiet} ${styles.filterToggle}`}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <TuneIcon fontSize="small" />
            Фільтри
            {active > 0 && <span className={styles.filterCount}>{active}</span>}
          </button>
          {open && <div className={styles.filterPanel}>{children}</div>}
        </>
      ) : (
        children
      )}
    </div>
  )
}

// options: [[value, label]]; порожнє значення — без фільтра
export function FilterSelect({ label, value, onChange, options, allLabel }) {
  return (
    <select
      aria-label={label}
      className={`${styles.select} ${allLabel && value ? styles.selectActive : ''}`}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
    >
      {allLabel && <option value="">{allLabel}</option>}
      {options.map(([optionValue, optionLabel]) => (
        <option key={optionValue} value={optionValue}>
          {optionLabel}
        </option>
      ))}
    </select>
  )
}
