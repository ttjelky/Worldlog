import styles from './SegmentedPills.module.css'

/**
 * SegmentedPills — M3 Expressive перемикач вкладок/фільтрів (стиль Проєкти/Ідеї).
 */
export function SegmentedPills({ options, value, onChange, tone = 'surface', ariaLabel, className = '' }) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${styles.group} ${tone === 'glass' ? styles.glass : ''} ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`${styles.pill} ${active ? styles.active : ''}`}
            onClick={() => onChange(opt.value)}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className={styles.pillCount}>{opt.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
