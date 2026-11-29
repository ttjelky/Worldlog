import { useMemo, useRef, useState } from 'react'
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
  TextField,
} from '@mui/material'
import { Add as AddIcon, CalendarToday as CalendarTodayIcon, Check as CheckIcon, ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon, DeleteOutlined as DeleteOutlinedIcon, DragIndicator as DragIndicatorIcon, EditOutlined as EditOutlinedIcon, FolderOutlined as FolderOutlinedIcon, CheckCircleOutline as CheckCircleOutlineIcon, PixelCheckbox, PixelCheckboxChecked } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFlipList } from '../../../../shared/hooks/useFlipList'
import {
  formatLocalDate,
  isOverdueDate,
  todayLocal,
  toLocalISODate,
  tomorrowLocal,
} from '../../../../shared/utils/dates'
import { useExpandableCard } from '../shared/ExpandableCard'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import RelationshipButton from '../shared/RelationshipButton'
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
const empty = { title: '', description: '', priority: 'medium', due_date: '' }

const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1)
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1)
const monthLabel = (d) => {
  const s = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' }).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function cleanTodoPayload(form, editing) {
  return {
    title: (form.title || '').trim(),
    description: form.description || '',
    priority: form.priority || 'medium',
    due_date: form.due_date || null,
    ...(editing ? {} : { is_done: false }),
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
  const [overDate, setOverDate] = useState(null)
  const canEdit = userRole && userRole !== 'viewer'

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
        .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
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
      if (p.due_date) map[p.due_date] = (map[p.due_date] || 0) + 1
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

  // Перетягування: у списку без фільтрів — зміна порядку; в календарі — перенесення на день.
  const listDndEnabled =
    canEdit && viewMode === 'list' && scope === 'unassigned' && !priorityFilter && !q
  const calDndEnabled = canEdit && viewMode === 'calendar' && section.modal
  const dndEnabled = listDndEnabled || calDndEnabled

  const [drag, setDrag] = useState(null)
  const listRef = useRef(null)
  const snapshotTodoRects = useFlipList(listRef, [allTodos])

  const undo = useUndo()
  const { notify } = useFeedback()

  const mutation = useMutation({
    mutationFn: (payload) =>
      editing
        ? api.patch(`/worlds/${worldId}/todos/${editing.id}/`, payload)
        : api.post(`/worlds/${worldId}/todos/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: todosKey })
      qc.invalidateQueries({ queryKey: projectsKey })
      qc.invalidateQueries({ queryKey: worldKey })
    },
    onError: (err) => {
      const data = err?.response?.data
      notify(data?.title?.[0] || data?.due_date?.[0] || data?.detail || 'Не вдалося зберегти завдання')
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

  const moveTodo = async (fromId, toId) => {
    const sorted = [...unassignedTodos].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || b.id - a.id,
    )
    const ids = sorted.map((t) => t.id)
    const from = ids.indexOf(fromId)
    if (from === -1) return
    ids.splice(from, 1)
    const to = toId == null ? ids.length : ids.indexOf(toId)
    if (to === -1) return
    ids.splice(to, 0, fromId)
    if (ids.join(',') === sorted.map((t) => t.id).join(',')) return
    const prev = qc.getQueryData(todosKey)
    qc.setQueryData(todosKey, (old) =>
      (old ?? []).map((t) => {
        const i = ids.indexOf(t.id)
        return i === -1 ? t : { ...t, order: i }
      }),
    )
    try {
      await api.post(`/worlds/${worldId}/todos/reorder/`, { project: null, ids })
    } catch {
      if (prev) qc.setQueryData(todosKey, prev)
      notify('Не вдалося змінити порядок завдань')
    } finally {
      qc.invalidateQueries({ queryKey: todosKey })
      qc.invalidateQueries({ queryKey: projectsKey })
      qc.invalidateQueries({ queryKey: worldKey })
    }
  }

  const reschedule = async (id, iso) => {
    const t = allTodos.find((x) => x.id === id)
    if (!t || t.due_date === iso) return
    snapshotTodoRects()
    const prev = qc.getQueryData(todosKey)
    qc.setQueryData(todosKey, (old) =>
      (old ?? []).map((x) => (x.id === id ? { ...x, due_date: iso } : x)),
    )
    try {
      await api.patch(`/worlds/${worldId}/todos/${id}/`, { due_date: iso })
    } catch {
      if (prev) qc.setQueryData(todosKey, prev)
      notify('Не вдалося перенести завдання')
    } finally {
      qc.invalidateQueries({ queryKey: todosKey })
      qc.invalidateQueries({ queryKey: projectsKey })
      qc.invalidateQueries({ queryKey: worldKey })
    }
  }

  const onTodoDragStart = (e, id) => {
    if (!dndEnabled) return
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(id))
    requestAnimationFrame(() => setDrag({ id }))
  }

  const onTodoDragOver = (e, id) => {
    if (!drag || !listDndEnabled) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDrag((d) => (d && d.over !== id ? { ...d, over: id } : d))
  }

  const onTodoDrop = (e, targetId) => {
    e.preventDefault()
    e.stopPropagation()
    if (!drag || !listDndEnabled) return
    const sourceId = drag.id
    setDrag(null)
    if (sourceId === targetId) return
    snapshotTodoRects()
    moveTodo(sourceId, targetId)
  }

  const onTodoDropEnd = (e) => {
    e.preventDefault()
    if (!drag || !listDndEnabled) return
    const sourceId = drag.id
    setDrag(null)
    snapshotTodoRects()
    moveTodo(sourceId, null)
  }

  const openNew = () => {
    setEditing(null)
    setForm({
      ...empty,
      due_date: viewMode === 'calendar' ? todayLocal() : '',
    })
    setOpen(true)
  }
  const openEdit = (t) => {
    setEditing(t)
    setForm({
      title: t.title || '',
      description: t.description || '',
      priority: t.priority || 'medium',
      due_date: t.due_date || '',
    })
    setOpen(true)
  }
  const submit = (e) => {
    e.preventDefault()
    if (!(form.title || '').trim() || mutation.isPending) return
    mutation
      .mutateAsync(cleanTodoPayload(form, editing))
      .then(() => setOpen(false))
      .catch(() => {})
  }

  const [quickTitle, setQuickTitle] = useState('')
  const quickAddMutation = useMutation({
    mutationFn: (title) =>
      api.post(`/worlds/${worldId}/todos/`, {
        title,
        description: '',
        priority: priorityFilter || 'medium',
        due_date: viewMode === 'calendar' ? todayLocal() : null,
        is_done: false,
      }),
    onSuccess: () => {
      setQuickTitle('')
      qc.invalidateQueries({ queryKey: todosKey })
      qc.invalidateQueries({ queryKey: worldKey })
    },
    onError: (e) => {
      const data = e.response?.data
      notify(data?.title?.[0] || data?.detail || 'Не вдалося додати завдання')
    },
  })
  const submitQuickTodo = (e) => {
    e.preventDefault()
    const title = quickTitle.trim()
    if (!title || quickAddMutation.isPending) return
    quickAddMutation.mutate(title)
  }

  const doneAll = allTodos.filter((t) => t.is_done).length
  const visibleDone = visibleTodos.filter((t) => t.is_done).length
  const percent = allTodos.length ? Math.round((doneAll / allTodos.length) * 100) : 0

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<CheckCircleOutlineIcon fontSize="small" />}
          title="Задачі"
          count={`${doneAll}/${allTodos.length}`}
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
          {canEdit && <SectionAddButton label="Нова задача" onClick={openNew} />}
          <SectionExpandButton />
        </div>
      </div>

      {canEdit && viewMode === 'list' && (
        <form className={sharedStyles.quickAddForm} onSubmit={submitQuickTodo}>
          <input
            type="text"
            className={sharedStyles.quickAddInput}
            placeholder="Швидко додати задачу…"
            aria-label="Швидко додати задачу"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            disabled={quickAddMutation.isPending}
          />
          {quickTitle.trim() && (
            <button
              type="submit"
              className={sharedStyles.quickAddSubmit}
              disabled={quickAddMutation.isPending}
            >
              Додати
            </button>
          )}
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
                    } ${count > 0 ? styles.calHasTodos : ''} ${
                      overDate === iso ? styles.calDropOver : ''
                    }`}
                    onClick={() => setDateFilter(dateFilter === iso ? null : iso)}
                    onDragOver={
                      calDndEnabled
                        ? (e) => {
                            e.preventDefault()
                            e.dataTransfer.dropEffect = 'move'
                            setOverDate(iso)
                          }
                        : undefined
                    }
                    onDragLeave={
                      calDndEnabled
                        ? () => setOverDate((cur) => (cur === iso ? null : cur))
                        : undefined
                    }
                    onDrop={
                      calDndEnabled
                        ? (e) => {
                            e.preventDefault()
                            if (drag?.id != null) reschedule(drag.id, iso)
                            setDrag(null)
                            setOverDate(null)
                          }
                        : undefined
                    }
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
        ref={listRef}
        className={`${sharedStyles.body} ${styles.todoList} ${
          section.modal ? styles.todoListFull : ''
        } ${section.full && viewMode === 'list' ? styles.todoListWide : ''}`}
        onDragOver={listDndEnabled ? (e) => e.preventDefault() : undefined}
        onDrop={listDndEnabled ? onTodoDropEnd : undefined}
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
              className={`${styles.todoItem} ${t.is_done ? styles.todoItemDone : ''} ${
                drag?.id === t.id ? styles.todoDragging : ''
              } ${drag?.over === t.id ? styles.todoDragOver : ''}`}
              draggable={dndEnabled}
              onDragStart={dndEnabled ? (e) => onTodoDragStart(e, t.id) : undefined}
              onDragOver={listDndEnabled ? (e) => onTodoDragOver(e, t.id) : undefined}
              onDrop={listDndEnabled ? (e) => onTodoDrop(e, t.id) : undefined}
              onDragEnd={() => {
                setDrag(null)
                setOverDate(null)
              }}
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
              {dndEnabled && (
                <DragIndicatorIcon className={styles.dragHandle} aria-hidden="true" />
              )}
              <Checkbox
                icon={<PixelCheckbox />}
                checkedIcon={<PixelCheckboxChecked />}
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
              <div className={styles.rowActions}>
                <RelationshipButton
                  worldId={worldId}
                  sourceType="todo"
                  sourceId={t.id}
                  name={t.title}
                  accent={accent}
                  canEdit={canEdit}
                />
                {canEdit && (
                  <>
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
                  </>
                )}
              </div>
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
          <DialogTitle>{editing ? 'Редагувати завдання' : 'Нове завдання'}</DialogTitle>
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
