import { priorities } from './todoMeta'
import styles from './TodosSection.module.css'

export default function TodoFilters({
  search,
  setSearch,
  scope,
  setScope,
  priorityFilter,
  setPriorityFilter,
}) {
  return (
    <div className={styles.priorityFilters} role="group" aria-label="Фільтри завдань">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Пошук завдань…"
        aria-label="Пошук завдань"
        className={styles.searchInput}
      />
      <button
        type="button"
        aria-pressed={scope === 'all'}
        className={`${styles.priorityFilterChip} ${scope === 'all' ? styles.priorityFilterChipActive : ''}`}
        onClick={() => setScope((s) => (s === 'all' ? 'unassigned' : 'all'))}
      >
        {scope === 'all' ? 'Усі задачі' : 'Без проєкту'}
      </button>
      {Object.entries(priorities).map(([value, [color, label]]) => (
        <button
          key={value}
          type="button"
          aria-pressed={priorityFilter === value}
          className={`${styles.priorityFilterChip} ${priorityFilter === value ? styles.priorityFilterChipActive : ''}`}
          onClick={() => setPriorityFilter(priorityFilter === value ? null : value)}
        >
          <span className={styles.priorityDot} style={{ background: color }} />
          {label}
        </button>
      ))}
    </div>
  )
}
