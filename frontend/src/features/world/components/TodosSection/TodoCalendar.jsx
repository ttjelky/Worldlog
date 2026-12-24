import { useMemo } from 'react'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { todayLocal, toLocalISODate } from '../../../../shared/utils/dates'
import { addMonths, monthLabel, startOfMonth, WEEKDAYS } from './todoMeta'
import styles from './TodosSection.module.css'

export default function TodoCalendar({
  allTodos,
  projects,
  month,
  setMonth,
  dateFilter,
  setDateFilter,
}) {
  const countsByDate = useMemo(() => {
    const map = {}
    allTodos.forEach((t) => {
      if (t.due_date && !t.is_done) map[t.due_date] = (map[t.due_date] || 0) + 1
    })
    projects.forEach((p) => {
      const completed = (p.todos_count ?? 0) > 0 && (p.todos_done ?? 0) >= p.todos_count
      if (p.due_date && !completed) map[p.due_date] = (map[p.due_date] || 0) + 1
    })
    return map
  }, [allTodos, projects])

  const monthCells = useMemo(() => {
    const y = month.getFullYear()
    const m = month.getMonth()
    const lead = (new Date(y, m, 1).getDay() + 6) % 7
    const days = new Date(y, m + 1, 0).getDate()
    const cells = []
    for (let i = 0; i < lead; i++) cells.push(null)
    for (let d = 1; d <= days; d++) cells.push(new Date(y, m, d))
    return cells
  }, [month])
  const localToday = todayLocal()

  return (
    <>
      <div className={styles.calendar}>
        <div className={styles.calHeader}>
          <button
            type="button"
            className={styles.calNavBtn}
            aria-label="Попередній місяць"
            onClick={() => setMonth(addMonths(month, -1))}
          >
            <ChevronLeftIcon fontSize="small" />
          </button>
          <span className={styles.calTitle}>{monthLabel(month)}</span>
          <button
            type="button"
            className={styles.calNavBtn}
            aria-label="Наступний місяць"
            onClick={() => setMonth(addMonths(month, 1))}
          >
            <ChevronRightIcon fontSize="small" />
          </button>
          <button
            type="button"
            className={styles.calTodayBtn}
            onClick={() => {
              setMonth(startOfMonth(new Date()))
              setDateFilter(null)
            }}
          >
            Сьогодні
          </button>
        </div>
        <div
          key={toLocalISODate(month)}
          className={styles.calGrid}
          role="grid"
          aria-label="Календар задач"
        >
          {WEEKDAYS.map((d) => (
            <span key={d} className={styles.calWeekday}>
              {d}
            </span>
          ))}
          {monthCells.map((date, i) => {
            if (!date) return <span key={`e${i}`} className={styles.calEmpty} />
            const iso = toLocalISODate(date)
            const count = countsByDate[iso] || 0
            return (
              <button
                key={iso}
                type="button"
                className={`${styles.calDay} ${iso === localToday ? styles.calToday : ''} ${
                  dateFilter === iso ? styles.calSelected : ''
                } ${count > 0 ? styles.calHasTodos : ''}`}
                onClick={() => setDateFilter(dateFilter === iso ? null : iso)}
                aria-pressed={dateFilter === iso}
                aria-label={`${iso}, відкритих задач: ${count}`}
              >
                <span className={styles.calNum}>{date.getDate()}</span>
                {count > 0 && <span className={styles.calCount}>{count}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}
