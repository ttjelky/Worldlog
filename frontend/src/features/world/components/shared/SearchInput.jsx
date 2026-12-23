import SearchIcon from '@mui/icons-material/Search'
import styles from './window.module.css'

/** Поле пошуку в картках і вікнах світу: лупа й підказка скрізь однакові. */
export default function SearchInput({
  value,
  onChange,
  placeholder,
  label = placeholder,
  className = '',
  ...props
}) {
  return (
    <div className={`${styles.search} ${className}`}>
      <SearchIcon fontSize="small" aria-hidden="true" />
      <input
        type="search"
        className={styles.input}
        placeholder={placeholder}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </div>
  )
}
