import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import CalendarTodayIcon from '@mui/icons-material/CalendarToday'
import CheckIcon from '@mui/icons-material/Check'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import {
  CheckCircleOutline as CheckCircleOutlineIcon,
  FolderOutlined as FolderOutlinedIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { formatLocalDate, todayLocal, tomorrowLocal } from '../../../../shared/utils/dates'
import { useExpandableCard } from '../shared/expandableCardContext'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import TodoCalendar from './TodoCalendar'
import TodoComposer from './TodoComposer'
import TodoEditDialog from './TodoEditDialog'
import TodoFilters from './TodoFilters'
import TodoRow from './TodoRow'
import { useTodoCardHeight } from './useTodoCardHeight'
import { useTodoComposer } from './useTodoComposer'
import sharedStyles from '../shared/section.module.css'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useLocations } from '../shared/locationData'
import styles from './TodosSection.module.css'
import { empty, startOfMonth, cleanTodoPayload } from './todoMeta'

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

  const composer = useTodoComposer({ worldId, viewMode, dateFilter })
  const { cardRef, lockedCardHeight, lockCardHeight } = useTodoCardHeight({
    isModal: section.modal,
    isLoading,
    itemCount: visibleTodos.length,
    composerExpanded: composer.composerExpanded,
  })
  const handleComposerFocus = () => {
    lockCardHeight()
    composer.setComposerFocused(true)
  }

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
        <TodoComposer
          worldId={worldId}
          accent={accent}
          composer={composer}
          onFocus={handleComposerFocus}
        />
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
        <TodoFilters
          search={search}
          setSearch={setSearch}
          scope={scope}
          setScope={setScope}
          priorityFilter={priorityFilter}
          setPriorityFilter={setPriorityFilter}
        />
      )}

      {section.modal && viewMode === 'calendar' && (
        <TodoCalendar
          allTodos={allTodos}
          projects={projects}
          month={month}
          setMonth={setMonth}
          dateFilter={dateFilter}
          setDateFilter={setDateFilter}
        />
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
        {visibleTodos.map((t) => (
          <TodoRow
            key={t.id}
            todo={t}
            projectName={t.project ? projectNames.get(t.project) : null}
            worldId={worldId}
            locations={locations}
            canEdit={canEdit}
            onToggle={(todo) => toggle.mutate(todo)}
            onEdit={openEdit}
            onDelete={deleteTodo}
          />
        ))}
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

      <TodoEditDialog
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        saving={mutation.isPending}
        worldId={worldId}
        accent={accent}
        form={form}
        setForm={setForm}
        projects={projects}
        players={players}
      />
    </div>
  )
}
