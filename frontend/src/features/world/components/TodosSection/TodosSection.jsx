import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Popover,
  TextField,
} from '@mui/material'
import CalendarTodayIcon from '@mui/icons-material/CalendarToday'
import CheckIcon from '@mui/icons-material/Check'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import {
  CheckCircleOutline as CheckCircleOutlineIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  FolderOutlined as FolderOutlinedIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import {
  formatLocalDate,
  isOverdueDate,
  todayLocal,
  toLocalISODate,
  tomorrowLocal,
} from '../../../../shared/utils/dates'
import { useExpandableCard } from '../shared/ExpandableCard'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import LocationBadgeText from '../shared/LocationBadgeText'
import { useLocations } from '../shared/locationData'
import styles from './TodosSection.module.css'

const priorities = {
  low: ['#B7EAC7', 'Низький'],
  medium: ['#FFE29A', 'Середній'],
  high: ['#FFB199', 'Високий'],
  urgent: ['#FF8A80', 'Терміновий'],
}
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']
const empty = {
  title: '',
  description: '',
  priority: 'medium',
  due_date: '',
  project: '',
  assigned_player: '',
}

const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1)
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1)
const nextWeekLocal = () => {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return toLocalISODate(d)
}
const monthLabel = (d) => {
  const s = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' }).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function formatDueTriggerLabel(iso) {
  if (!iso) return 'Дедлайн'
  if (iso === todayLocal()) return 'Сьогодні'
  if (iso === tomorrowLocal()) return 'Завтра'
  return formatLocalDate(iso, { day: 'numeric', month: 'short' })
}

function cleanTodoPayload(form) {
  return {
    title: (form.title || '').trim(),
    description: form.description || '',
    priority: form.priority || 'medium',
    due_date: form.due_date || null,
    project: form.project ? Number(form.project) : null,
    assigned_player: form.assigned_player ? Number(form.assigned_player) : null,
  }
}

export default function TodosSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [viewMode, setViewMode] = useState('list') // 'list' | 'calendar'
  const [scope, setScope] = useState('unassigned') // 'unassigned' | 'all'
  const [priorityFilter, setPriorityFilter] = useState(null)
  const [dateFilter, setDateFilter] = useState(null) // null | 'today' | 'tomorrow' | 'YYYY-MM-DD'
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [search, setSearch] = useState('')
  const canEdit = userRole && userRole !== 'viewer'

  // Inline Apple Reminders-style composer state
  const [quickTitle, setQuickTitle] = useState('')
  const [quickPriority, setQuickPriority] = useState('medium')
  const [quickDueDate, setQuickDueDate] = useState('')
  const [composerFocused, setComposerFocused] = useState(false)
  const [dueAnchor, setDueAnchor] = useState(null)
  const [priorityAnchor, setPriorityAnchor] = useState(null)
  const [lockedCardHeight, setLockedCardHeight] = useState(null)
  const cardRef = useRef(null)
  const prevCardHeightRef = useRef(null)
  const heightAnimRef = useRef(null)
  const unlockHeightTimer = useRef(null)
  const composerRef = useRef(null)
  const titleInputRef = useRef(null)

  const todosKey = queryKeys.todos(worldId)
  const projectsKey = queryKeys.projects(worldId)
  const worldKey = queryKeys.world(worldId)

  const { data: allTodos = [], isLoading } = useQuery({
    queryKey: todosKey,
    queryFn: () => api.get(`/worlds/${worldId}/todos/`).then((r) => r.data),
  })
  const { data: projects = [] } = useQuery({
    queryKey: projectsKey,
    queryFn: () => api.get(`/worlds/${worldId}/projects/`).then((r) => r.data),
  })
  const { data: players = [] } = useQuery({
    queryKey: queryKeys.players(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/players/`).then((r) => r.data),
  })
  const { data: locations = [] } = useLocations(worldId)

  const projectNames = useMemo(() => {
    const map = new Map()
    projects.forEach((p) => map.set(p.id, p.title))
    return map
  }, [projects])

  const unassignedTodos = useMemo(() => allTodos.filter((t) => !t.project), [allTodos])
  const baseList = useMemo(() => {
    if (viewMode === 'calendar') {
      return allTodos
        .filter((t) => t.due_date)
        .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
    }
    const list = scope === 'all' ? allTodos : unassignedTodos
    return [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || b.id - a.id)
  }, [viewMode, scope, allTodos, unassignedTodos])

  const q = search.trim().toLowerCase()
  const visibleTodos = useMemo(() => {
    let list = baseList
    if (q) {
      list = list.filter(
        (t) =>
          (t.title || '').toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q),
      )
    }
    if (priorityFilter) {
      list = list.filter((t) => t.priority === priorityFilter)
    }
    if (viewMode === 'calendar' && dateFilter) {
      if (dateFilter === 'today') list = list.filter((t) => t.due_date === todayLocal())
      else if (dateFilter === 'tomorrow') list = list.filter((t) => t.due_date === tomorrowLocal())
      else list = list.filter((t) => t.due_date === dateFilter)
    }
    return list
  }, [baseList, q, priorityFilter, viewMode, dateFilter])

  // Дедлайни проєктів для обраної дати в режимі календаря
  const calendarProjects = useMemo(() => {
    if (viewMode !== 'calendar') return []
    const dated = projects.filter((p) => p.due_date)
    if (!dateFilter) return dated
    const target =
      dateFilter === 'today'
        ? todayLocal()
        : dateFilter === 'tomorrow'
          ? tomorrowLocal()
          : dateFilter
    return dated.filter((p) => p.due_date === target)
  }, [viewMode, projects, dateFilter])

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
  const localTomorrow = tomorrowLocal()
  const localNextWeek = nextWeekLocal()

  const undo = useUndo()
  const { notify } = useFeedback()

  const mutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/worlds/${worldId}/todos/${id}/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: todosKey })
      qc.invalidateQueries({ queryKey: projectsKey })
      qc.invalidateQueries({ queryKey: worldKey })
    },
    onError: (err) => {
      const data = err?.response?.data
      notify(
        data?.title?.[0] || data?.due_date?.[0] || data?.detail || 'Не вдалося зберегти завдання',
      )
    },
  })

  const toggle = useMutation({
    mutationFn: (todo) =>
      api.patch(`/worlds/${worldId}/todos/${todo.id}/`, { is_done: !todo.is_done }),
    onMutate: async (todo) => {
      await qc.cancelQueries({ queryKey: todosKey })
      const prev = qc.getQueryData(todosKey)
      qc.setQueryData(todosKey, (old) =>
        (old ?? []).map((x) => (x.id === todo.id ? { ...x, is_done: !todo.is_done } : x)),
      )
      return { prev }
    },
    onError: (_err, _todo, ctx) => {
      if (ctx?.prev) qc.setQueryData(todosKey, ctx.prev)
      notify('Не вдалося оновити завдання')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: todosKey })
      qc.invalidateQueries({ queryKey: projectsKey })
      qc.invalidateQueries({ queryKey: worldKey })
    },
  })

  const deleteTodo = (t) =>
    undo.deleteItem({
      id: t.id,
      url: `/worlds/${worldId}/todos/${t.id}/`,
      queryKeys: [todosKey, projectsKey, worldKey],
      message: `Завдання «${t.title}» видалено`,
      nouns: ['завдання', 'завдання', 'завдань'],
    })

  const deleteDone = () => {
    visibleTodos.filter((t) => t.is_done).forEach(deleteTodo)
  }

  const openEdit = (t) => {
    setEditing(t)
    setForm({
      title: t.title || '',
      description: t.description || '',
      priority: t.priority || 'medium',
      due_date: t.due_date || '',
      project: t.project ? String(t.project) : '',
      assigned_player: t.assigned_player ? String(t.assigned_player) : '',
    })
    setOpen(true)
  }
  const submit = (e) => {
    e.preventDefault()
    if (!editing || !(form.title || '').trim() || mutation.isPending) return
    mutation
      .mutateAsync({ id: editing.id, payload: cleanTodoPayload(form) })
      .then(() => setOpen(false))
      .catch(() => {})
  }

  const quickAddMutation = useMutation({
    mutationFn: ({ title, priority, due_date }) =>
      api.post(`/worlds/${worldId}/todos/`, {
        title,
        description: '',
        priority,
        due_date,
        is_done: false,
      }),
    onSuccess: (_res, variables) => {
      setQuickTitle('')
      setQuickPriority('medium')
      setQuickDueDate('')
      qc.invalidateQueries({ queryKey: todosKey })
      qc.invalidateQueries({ queryKey: worldKey })
      if (variables?.keepFocus !== false) {
        titleInputRef.current?.focus()
      } else {
        setComposerFocused(false)
      }
    },
    onError: (e) => {
      const data = e.response?.data
      notify(data?.title?.[0] || data?.due_date?.[0] || data?.detail || 'Не вдалося додати завдання')
    },
  })

  const createQuickTodo = useCallback(
    ({ keepFocus = true } = {}) => {
      const title = quickTitle.trim()
      if (!title || quickAddMutation.isPending) return false
      const fallbackCalendarDue =
        viewMode === 'calendar'
          ? dateFilter === 'tomorrow'
            ? localTomorrow
            : dateFilter && dateFilter !== 'today'
              ? dateFilter
              : localToday
          : null
      quickAddMutation.mutate({
        title,
        priority: quickPriority,
        due_date: quickDueDate || fallbackCalendarDue,
        keepFocus,
      })
      return true
    },
    [
      quickTitle,
      quickPriority,
      quickDueDate,
      viewMode,
      dateFilter,
      localToday,
      localTomorrow,
      quickAddMutation,
    ],
  )

  const submitQuickTodo = (e) => {
    e.preventDefault()
    createQuickTodo({ keepFocus: true })
  }

  const composerExpanded =
    composerFocused ||
    quickTitle.trim().length > 0 ||
    Boolean(quickDueDate) ||
    quickPriority !== 'medium' ||
    Boolean(dueAnchor) ||
    Boolean(priorityAnchor)

  // Знімаємо фіксацію висоти картки після завершення анімації згортання композера
  useEffect(() => {
    if (unlockHeightTimer.current) {
      clearTimeout(unlockHeightTimer.current)
      unlockHeightTimer.current = null
    }
    if (section.modal) {
      setLockedCardHeight(null)
      return undefined
    }
    if (!composerExpanded && lockedCardHeight !== null) {
      unlockHeightTimer.current = setTimeout(() => {
        unlockHeightTimer.current = null
        setLockedCardHeight(null)
      }, 260)
    }
    return () => {
      if (unlockHeightTimer.current) {
        clearTimeout(unlockHeightTimer.current)
        unlockHeightTimer.current = null
      }
    }
  }, [composerExpanded, lockedCardHeight, section.modal])

  const handleComposerFocus = () => {
    if (unlockHeightTimer.current) {
      clearTimeout(unlockHeightTimer.current)
      unlockHeightTimer.current = null
    }
    if (!section.modal && !composerExpanded && lockedCardHeight === null && cardRef.current) {
      const h = cardRef.current.getBoundingClientRect().height
      if (h > 0) {
        prevCardHeightRef.current = h
        setLockedCardHeight(h)
      }
    }
    setComposerFocused(true)
  }

  // Плавна зміна висоти картки при додаванні або видаленні задачі
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el || section.modal || isLoading) return
    if (lockedCardHeight !== null) return

    heightAnimRef.current?.cancel()
    heightAnimRef.current = null

    const nextHeight = el.getBoundingClientRect().height
    const prevHeight = prevCardHeightRef.current
    prevCardHeightRef.current = nextHeight

    if (
      prevHeight == null ||
      prevHeight <= 0 ||
      nextHeight <= 0 ||
      Math.abs(nextHeight - prevHeight) < 2 ||
      typeof el.animate !== 'function'
    ) {
      return
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    const anim = el.animate(
      [
        { height: `${prevHeight}px`, maxHeight: `${prevHeight}px` },
        { height: `${nextHeight}px`, maxHeight: `${nextHeight}px` },
      ],
      { duration: 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    )
    heightAnimRef.current = anim
    anim.onfinish = () => {
      if (heightAnimRef.current === anim) heightAnimRef.current = null
    }
  }, [visibleTodos.length, lockedCardHeight, section.modal, isLoading])

  // Клік за межами поля нової задачі: якщо введено текст і не відкриті поповери
  // дедлайну / пріоритету — автоматично додаємо задачу до списку.
  useEffect(() => {
    if (!composerExpanded) return undefined
    const handleOutsidePointerDown = (e) => {
      if (dueAnchor || priorityAnchor) return
      const formEl = composerRef.current
      if (!formEl || formEl.contains(e.target)) return
      if (quickTitle.trim()) {
        createQuickTodo({ keepFocus: false })
      } else {
        setComposerFocused(false)
      }
    }
    document.addEventListener('pointerdown', handleOutsidePointerDown)
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown)
  }, [composerExpanded, dueAnchor, priorityAnchor, quickTitle, createQuickTodo])

  const [quickPriorityDot, quickPriorityLabel] = priorities[quickPriority] || priorities.medium

  const doneAll = allTodos.filter((t) => t.is_done).length
  const doneUnassigned = unassignedTodos.filter((t) => t.is_done).length
  const visibleDone = visibleTodos.filter((t) => t.is_done).length
  const percent = allTodos.length ? Math.round((doneAll / allTodos.length) * 100) : 0
  const headerCount =
    !section.modal && scope === 'unassigned'
      ? `${doneUnassigned}/${unassignedTodos.length}`
      : `${doneAll}/${allTodos.length}`

  return (
    <div
      ref={cardRef}
      className={sharedStyles.card}
      style={{
        '--accent': accent,
        ...(!section.modal && lockedCardHeight
          ? { height: `${lockedCardHeight}px`, maxHeight: `${lockedCardHeight}px` }
          : null),
      }}
    >
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<CheckCircleOutlineIcon fontSize="small" />}
          title="Задачі"
          count={headerCount}
        />
        <div className={styles.headerActions}>
          {section.modal && (
            <div className={styles.viewSwitch} role="group" aria-label="Режим відображення">
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                className={`${styles.viewBtn} ${viewMode === 'list' ? styles.viewBtnActive : ''}`}
                onClick={() => setViewMode('list')}
              >
                Список
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'calendar'}
                className={`${styles.viewBtn} ${viewMode === 'calendar' ? styles.viewBtnActive : ''}`}
                onClick={() => setViewMode('calendar')}
              >
                Календар
              </button>
            </div>
          )}
          {canEdit && visibleDone > 0 && (
            <button
              type="button"
              className={styles.filterBtnDeleteDone}
              onClick={deleteDone}
              title="Видалити виконані"
              aria-label="Видалити виконані"
            >
              <span className={styles.deleteDoneIcon}>
                <DeleteOutlinedIcon fontSize="small" />
                <CheckIcon className={styles.deleteDoneCheck} />
              </span>
            </button>
          )}
          <SectionExpandButton />
        </div>
      </div>

      {canEdit && (
        <form
          ref={composerRef}
          className={`${styles.inlineComposer} ${composerExpanded ? styles.inlineComposerActive : ''}`}
          onSubmit={submitQuickTodo}
          onFocus={handleComposerFocus}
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
              disabled={quickAddMutation.isPending}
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
                  disabled={!quickTitle.trim() || quickAddMutation.isPending}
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
      )}

      {section.modal && allTodos.length > 0 && (
        <div className={styles.summary}>
          <div className={styles.summaryBar}>
            <div className={styles.summaryFill} style={{ width: `${percent}%` }} />
          </div>
          <span className={styles.summaryText}>
            Виконано {doneAll} з {allTodos.length} ({percent}%)
          </span>
        </div>
      )}

      {(section.full || section.modal) && viewMode === 'list' && (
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
      )}

      {section.modal && viewMode === 'calendar' && (
        <>
          <div className={styles.priorityFilters} role="group" aria-label="Фільтр за датою">
            {[
              [null, 'Усі з датою'],
              ['today', 'Сьогодні'],
              ['tomorrow', 'Завтра'],
            ].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={dateFilter === value}
                className={`${styles.priorityFilterChip} ${dateFilter === value ? styles.priorityFilterChipActive : ''}`}
                onClick={() => setDateFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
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
            <div className={styles.calGrid} role="grid" aria-label="Календар завдань">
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
                    aria-label={`${iso}, відкритих завдань: ${count}`}
                  >
                    <span className={styles.calNum}>{date.getDate()}</span>
                    {count > 0 && <span className={styles.calCount}>{count}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}

      <div
        className={`${sharedStyles.body} ${styles.todoList} ${
          section.modal ? styles.todoListFull : ''
        } ${section.full && viewMode === 'list' ? styles.todoListWide : ''}`}
      >
        {calendarProjects.map((p) => (
          <div key={`proj-${p.id}`} className={styles.projectDueRow}>
            <FolderOutlinedIcon fontSize="small" />
            <span className={styles.projectDueTitle}>Проєкт: {p.title}</span>
            <span className={styles.dueChip}>
              <CalendarTodayIcon sx={{ fontSize: 12 }} />
              {formatLocalDate(p.due_date, { day: 'numeric', month: 'short' })}
            </span>
          </div>
        ))}
        {visibleTodos.map((t) => {
          const [dot, label] = priorities[t.priority] || priorities.medium
          const isOverdue = !t.is_done && t.due_date && isOverdueDate(t.due_date)
          const projectName = t.project ? projectNames.get(t.project) : null
          return (
            <div
              key={t.id}
              data-slot-id={t.id}
              className={`${styles.todoItem} ${t.is_done ? styles.todoItemDone : ''}`}
              onClick={canEdit ? () => toggle.mutate(t) : undefined}
              onKeyDown={
                canEdit
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        toggle.mutate(t)
                      }
                    }
                  : undefined
              }
              role={canEdit ? 'checkbox' : undefined}
              aria-checked={canEdit ? !!t.is_done : undefined}
              tabIndex={canEdit ? 0 : undefined}
              style={canEdit ? undefined : { cursor: 'default' }}
            >
              <Checkbox
                className={styles.todoCheckbox}
                checked={t.is_done}
                disabled={!canEdit}
                onClick={(e) => e.stopPropagation()}
                onChange={() => {
                  if (canEdit) toggle.mutate(t)
                }}
                size="small"
              />
              <div className={styles.todoText}>
                <div className={styles.todoTitleRow}>
                  <div className={styles.todoTitle}>
                    <LocationBadgeText text={t.title} worldId={worldId} locations={locations} />
                  </div>
                </div>
                {t.description && (
                  <div className={styles.todoDesc}>
                    <LocationBadgeText
                      text={t.description}
                      worldId={worldId}
                      locations={locations}
                      small
                    />
                  </div>
                )}
              </div>
              <div className={styles.todoChips}>
                {projectName && (
                  <span className={styles.projectChip} title={`Проєкт: ${projectName}`}>
                    <FolderOutlinedIcon sx={{ fontSize: 12 }} />
                    {projectName}
                  </span>
                )}
                {t.due_date && (
                  <span
                    className={`${styles.dueChip} ${isOverdue ? styles.dueChipOverdue : ''}`}
                    title={
                      isOverdue
                        ? `Прострочено: ${formatLocalDate(t.due_date)}`
                        : formatLocalDate(t.due_date)
                    }
                  >
                    <CalendarTodayIcon sx={{ fontSize: 12 }} />
                    {formatLocalDate(t.due_date, { day: 'numeric', month: 'short' })}
                  </span>
                )}
                <span className={styles.priorityChip}>
                  <span className={styles.priorityDot} style={{ background: dot }} />
                  {label}
                </span>
              </div>
              {canEdit && (
                <div className={styles.rowActions}>
                  <IconButton
                    size="small"
                    aria-label="Редагувати завдання"
                    onClick={(e) => {
                      e.stopPropagation()
                      openEdit(t)
                    }}
                  >
                    <EditOutlinedIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Видалити завдання"
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteTodo(t)
                    }}
                  >
                    <DeleteOutlinedIcon fontSize="small" />
                  </IconButton>
                </div>
              )}
            </div>
          )
        })}
        {isLoading ? (
          <p className={sharedStyles.emptyMsg}>Завантаження завдань…</p>
        ) : (
          visibleTodos.length === 0 &&
          calendarProjects.length === 0 && (
            <p className={sharedStyles.emptyMsg}>
              {allTodos.length === 0
                ? 'Плани ще не складені. Додай перше завдання.'
                : !section.modal && scope === 'unassigned' && unassignedTodos.length === 0
                  ? 'Усі задачі привʼязані до проєктів. Розгорни картку, щоб переглянути всі.'
                  : 'Нічого не знайдено за обраними фільтрами.'}
            </p>
          )
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => !mutation.isPending && setOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
        }}
      >
        <form onSubmit={submit}>
          <DialogTitle>Редагувати завдання</DialogTitle>
          <DialogContent>
            <div className={sharedStyles.formFields}>
              <LocationRichTextEditor
                worldId={worldId}
                label="Назва"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
                autoFocus
              />
              <LocationRichTextEditor
                worldId={worldId}
                label="Опис"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                multiline
                minRows={2}
              />
              <TextField
                label="Пріоритет"
                select
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              >
                {Object.entries(priorities).map(([k, v]) => (
                  <MenuItem key={k} value={k}>
                    {v[1]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Дедлайн (необов'язково)"
                type="date"
                value={form.due_date || ''}
                onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="Проєкт (необов'язково)"
                select
                value={form.project || ''}
                onChange={(e) => setForm((f) => ({ ...f, project: e.target.value }))}
              >
                <MenuItem value="">Без проєкту</MenuItem>
                {projects.map((p) => (
                  <MenuItem key={p.id} value={String(p.id)}>
                    {p.title}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Виконавець (необов'язково)"
                select
                value={form.assigned_player || ''}
                onChange={(e) => setForm((f) => ({ ...f, assigned_player: e.target.value }))}
              >
                <MenuItem value="">Не призначено</MenuItem>
                {players.map((pl) => (
                  <MenuItem key={pl.id} value={String(pl.id)}>
                    {pl.nickname}
                  </MenuItem>
                ))}
              </TextField>
            </div>
          </DialogContent>
          <DialogActions className={sharedStyles.dialogActions}>
            <Button
              onClick={() => setOpen(false)}
              className={sharedStyles.dialogBtnCancel}
              disabled={mutation.isPending}
            >
              Скасувати
            </Button>
            <Button
              type="submit"
              className={sharedStyles.dialogBtnSubmit}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Збереження…' : 'Зберегти'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  )
}
