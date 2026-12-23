import CloseIcon from '@mui/icons-material/Close'
import SearchIcon from '@mui/icons-material/Search'
import styles from './SearchField.module.css'

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  large = false,
  autoFocus,
  onBlur,
}) {
  return (
    <label className={`${styles.field} ${large ? styles.large : ''}`}>
      <SearchIcon fontSize="small" className={styles.icon} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoFocus={autoFocus}
        onBlur={onBlur}
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Очистити пошук">
          <CloseIcon fontSize="small" />
        </button>
      )}
    </label>
  )
}
