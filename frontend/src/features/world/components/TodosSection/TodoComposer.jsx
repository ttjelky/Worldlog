import { Checkbox, Popover } from '@mui/material'
import CalendarTodayIcon from '@mui/icons-material/CalendarTodayOutlined'
import CheckIcon from '@mui/icons-material/Check'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import { formatLocalDate, todayLocal, tomorrowLocal } from '../../../../shared/utils/dates'
import { formatDueTriggerLabel, nextWeekLocal, priorities } from './todoMeta'
import styles from './TodosSection.module.css'

export default function TodoComposer({ worldId, accent, composer, onFocus }) {
  const {
    composerRef,
    titleInputRef,
    quickTitle,
    setQuickTitle,
    quickPriority,
    setQuickPriority,
    quickDueDate,
    setQuickDueDate,
    dueAnchor,
    setDueAnchor,
    priorityAnchor,
    setPriorityAnchor,
    composerExpanded,
    setComposerFocused,
    submitQuickTodo,
    isAdding,
  } = composer
  const localToday = todayLocal()
  const localTomorrow = tomorrowLocal()
  const localNextWeek = nextWeekLocal()
  const [quickPriorityDot, quickPriorityLabel] = priorities[quickPriority] || priorities.medium

  return (
    <form
      ref={composerRef}
      className={`${styles.inlineComposer} ${composerExpanded ? styles.inlineComposerActive : ''}`}
      onSubmit={submitQuickTodo}
      onFocus={onFocus}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !dueAnchor && !priorityAnchor) {
          setComposerFocused(false)
        }
      }}
    >
      <div className={styles.inlineTopRow}>
        <Checkbox
          className={`${styles.todoCheckbox} ${styles.inlineCheckbox}`}
          checked={false}
          disabled
          size="small"
          aria-hidden="true"
          tabIndex={-1}
        />
        <input
          ref={titleInputRef}
          type="text"
          className={styles.inlineTitleInput}
          placeholder="Нова задача…"
          aria-label="Нова задача"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === 'Escape' &&
              !quickTitle.trim() &&
              !quickDueDate &&
              quickPriority === 'medium'
            ) {
              e.currentTarget.blur()
              setComposerFocused(false)
            }
          }}
          disabled={isAdding}
        />
      </div>
      <div
        className={`${styles.inlineToolbarCollapse} ${composerExpanded ? styles.inlineToolbarCollapseOpen : ''}`}
        aria-hidden={!composerExpanded}
      >
        <div className={styles.inlineToolbarInner}>
          <div className={styles.inlineToolbar}>
            <button
              type="button"
              tabIndex={composerExpanded ? 0 : -1}
              className={`${styles.inlinePickerBtn} ${quickDueDate ? styles.inlinePickerBtnActive : ''}`}
              aria-label="Обрати дедлайн"
              aria-expanded={Boolean(dueAnchor)}
              onClick={(e) => setDueAnchor(e.currentTarget)}
            >
              <CalendarTodayIcon sx={{ fontSize: 13 }} />
              <span>{formatDueTriggerLabel(quickDueDate)}</span>
              <KeyboardArrowDownIcon sx={{ fontSize: 15 }} />
            </button>

            <button
              type="button"
              tabIndex={composerExpanded ? 0 : -1}
              className={`${styles.inlinePickerBtn} ${quickPriority !== 'medium' ? styles.inlinePickerBtnActive : ''}`}
              aria-label="Обрати пріоритет"
              aria-expanded={Boolean(priorityAnchor)}
              onClick={(e) => setPriorityAnchor(e.currentTarget)}
            >
              <span className={styles.priorityDot} style={{ background: quickPriorityDot }} />
              <span>{quickPriorityLabel}</span>
              <KeyboardArrowDownIcon sx={{ fontSize: 15 }} />
            </button>

            <button
              type="submit"
              tabIndex={composerExpanded ? 0 : -1}
              className={styles.inlineSubmitBtn}
              disabled={!quickTitle.trim() || isAdding}
            >
              Додати
            </button>
          </div>
        </div>
      </div>

      <Popover
        open={Boolean(dueAnchor)}
        anchorEl={dueAnchor}
        onClose={() => setDueAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: { className: styles.composerPopover, style: { '--accent': accent } },
        }}
      >
        <div className={styles.popoverList}>
          <button
            type="button"
            className={`${styles.popoverOption} ${quickDueDate === localToday ? styles.popoverOptionActive : ''}`}
            onClick={() => {
              setQuickDueDate(localToday)
              setDueAnchor(null)
            }}
          >
            <span>Сьогодні</span>
            <span className={styles.popoverHint}>
              {formatLocalDate(localToday, { day: 'numeric', month: 'short' })}
            </span>
          </button>
          <button
            type="button"
            className={`${styles.popoverOption} ${quickDueDate === localTomorrow ? styles.popoverOptionActive : ''}`}
            onClick={() => {
              setQuickDueDate(localTomorrow)
              setDueAnchor(null)
            }}
          >
            <span>Завтра</span>
            <span className={styles.popoverHint}>
              {formatLocalDate(localTomorrow, { day: 'numeric', month: 'short' })}
            </span>
          </button>
          <button
            type="button"
            className={`${styles.popoverOption} ${quickDueDate === localNextWeek ? styles.popoverOptionActive : ''}`}
            onClick={() => {
              setQuickDueDate(localNextWeek)
              setDueAnchor(null)
            }}
          >
            <span>Через тиждень</span>
            <span className={styles.popoverHint}>
              {formatLocalDate(localNextWeek, { day: 'numeric', month: 'short' })}
            </span>
          </button>
          <div className={styles.popoverDivider} />
          <div className={styles.popoverDateBox}>
            <label className={styles.popoverDateLabel} htmlFor={`todo-due-${worldId}`}>
              Інша дата
            </label>
            <input
              id={`todo-due-${worldId}`}
              type="date"
              className={styles.popoverDateInput}
              aria-label="Дата дедлайну"
              value={quickDueDate}
              onChange={(e) => {
                setQuickDueDate(e.target.value)
                setDueAnchor(null)
              }}
            />
          </div>
          {quickDueDate && (
            <>
              <div className={styles.popoverDivider} />
              <button
                type="button"
                className={`${styles.popoverOption} ${styles.popoverClearBtn}`}
                onClick={() => {
                  setQuickDueDate('')
                  setDueAnchor(null)
                }}
              >
                Прибрати дедлайн
              </button>
            </>
          )}
        </div>
      </Popover>

      <Popover
        open={Boolean(priorityAnchor)}
        anchorEl={priorityAnchor}
        onClose={() => setPriorityAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: { className: styles.composerPopover, style: { '--accent': accent } },
        }}
      >
        <div className={styles.popoverList}>
          {Object.entries(priorities).map(([value, [color, label]]) => (
            <button
              key={value}
              type="button"
              className={`${styles.popoverOption} ${quickPriority === value ? styles.popoverOptionActive : ''}`}
              onClick={() => {
                setQuickPriority(value)
                setPriorityAnchor(null)
              }}
            >
              <span className={styles.priorityDot} style={{ background: color }} />
              <span>{label}</span>
              {quickPriority === value && <CheckIcon className={styles.popoverCheck} />}
            </button>
          ))}
        </div>
      </Popover>
    </form>
  )
}
