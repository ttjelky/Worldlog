import { Children, useState } from 'react'
import { Collapse } from '@mui/material'
import TuneIcon from '@mui/icons-material/Tune'
import SearchInput from './SearchInput'
import styles from './window.module.css'

// Пошук завжди на виду. Один фільтр стоїть поруч, кілька сховані за кнопкою;
// active — скільки з них зараз звужують список.
export default function FilterBar({ search, onSearch, placeholder, active = 0, children }) {
  const [open, setOpen] = useState(false)
  const collapsible = Children.toArray(children).length > 1
  return (
    <div className={styles.filters} role="search">
      <SearchInput value={search} onChange={onSearch} placeholder={placeholder} />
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
          <Collapse in={open} className={`${styles.collapse} ${styles.filterCollapse}`}>
            <div className={styles.filterPanel}>{children}</div>
          </Collapse>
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
