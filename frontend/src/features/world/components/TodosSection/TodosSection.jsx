import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import CalendarTodayIcon from '@mui/icons-material/CalendarTodayOutlined'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import { CheckCircleOutline as CheckCircleOutlineIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { formatLocalDate } from '../../../../shared/utils/dates'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { useSettling } from '../shared/useSettling'
import { useExpandableCard } from '../shared/expandableCardContext'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import TodoCalendar from './TodoCalendar'
import TodoComposer from './TodoComposer'
import TodoEditor from './TodoEditor'
import TodoRow from './TodoRow'
import { useTodoCardHeight } from './useTodoCardHeight'
import { useTodoComposer } from './useTodoComposer'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import { ItemWindow } from '../shared/ExpandableCard'
import SplitView from '../shared/SplitView'
import { useItemPanel } from '../shared/useItemPanel'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useLocations } from '../shared/locationData'
import styles from './TodosSection.module.css'
import { empty, priorities, startOfMonth, toForm } from './todoMeta'

export default function TodosSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const panel = useItemPanel({ empty, toForm })
  const [viewMode, setViewMode] = useState('list') // 'list' | 'calendar'
  const [projectFilter, setProjectFilter] = useState(null) // null | 'none' | id проєкту
  const [priorityFilter, setPriorityFilter] = useState(null)
  const [dateFilter, setDateFilter] = useState(null) // null | 'YYYY-MM-DD'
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

  const baseList = useMemo(() => {
    if (viewMode === 'calendar') {
      return allTodos
        .filter((t) => t.due_date)
        .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
    }
    return allTodos
      .filter((t) => !projectFilter || String(t.project ?? 'none') === projectFilter)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || b.id - a.id)
  }, [viewMode, projectFilter, allTodos])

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
      list = list.filter((t) => t.due_date === dateFilter)
    }
    return list
  }, [baseList, q, priorityFilter, viewMode, dateFilter])

  // Дедлайни проєктів для обраної дати в режимі календаря
  const calendarProjects = useMemo(() => {
    if (viewMode !== 'calendar') return []
    return projects.filter(
      (p) =>
        p.due_date &&
        (!dateFilter || p.due_date === dateFilter) &&
        !((p.todos_count ?? 0) > 0 && (p.todos_done ?? 0) >= p.todos_count),
    )
  }, [viewMode, projects, dateFilter])

  const [showDone, setShowDone] = useState(false)
  const { isDone, settle } = useSettling()
  const openTodos = visibleTodos.filter((t) => !isDone(t))
  const doneTodos = visibleTodos.filter(isDone)
  // Шукане показуємо одразу, навіть якщо задачу вже виконано
  const doneShown = showDone || Boolean(q)
  const listRef = useRef(null)
  useListMotion(listRef)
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
        data?.title?.[0] || data?.due_date?.[0] || data?.detail || 'Не вдалося зберегти задачу',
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
      notify('Не вдалося оновити задачу')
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
      message: `Задачу «${t.title}» видалено`,
      nouns: ['задача', 'задачі', 'задач'],
    })

  const deleteDone = () => {
    doneTodos.forEach(deleteTodo)
  }

  const save = (id, payload, onDone) => {
    if (mutation.isPending) return
    mutation.mutate({ id, payload }, { onSuccess: onDone })
  }

  const composer = useTodoComposer({ worldId, viewMode, dateFilter })
  const { cardRef, lockedCardHeight, lockCardHeight } = useTodoCardHeight({
    isModal: section.modal,
    isLoading,
    itemCount: openTodos.length + (doneShown ? doneTodos.length : 0),
    composerExpanded: composer.composerExpanded,
  })
  const handleComposerFocus = () => {
    lockCardHeight()
    composer.setComposerFocused(true)
  }

  const doneAll = allTodos.filter((t) => t.is_done).length

  const editor = (onClose) => (
    <TodoEditor
      key={panel.editor.id}
      worldId={worldId}
      accent={accent}
      initial={panel.editor.initial}
      saving={mutation.isPending}
      projects={projects}
      players={players}
      onSave={(payload) => save(panel.editor.id, payload, onClose)}
      onCancel={onClose}
    />
  )

  const renderTodo = (t) => (
    <TodoRow
      key={t.id}
      todo={t}
      projectName={t.project ? projectNames.get(t.project) : null}
      worldId={worldId}
      locations={locations}
      canEdit={canEdit}
      onToggle={(todo) => {
        settle(todo.id, !todo.is_done)
        toggle.mutate(todo)
      }}
      onEdit={(todo) => section.guard(() => panel.edit(todo))}
      onDelete={deleteTodo}
    />
  )

  const rows = (
    <>
      {canEdit && (
        <TodoComposer
          worldId={worldId}
          accent={accent}
          composer={composer}
          onFocus={handleComposerFocus}
        />
      )}
      {calendarProjects.map((p) => (
        <div key={`proj-${p.id}`} data-motion-id={`proj-${p.id}`} className={styles.projectDueRow}>
          <FolderOutlinedIcon fontSize="small" />
          <span className={styles.projectDueTitle}>Проєкт: {p.title}</span>
          <span className={styles.dueChip}>
            <CalendarTodayIcon sx={{ fontSize: 12 }} />
            {formatLocalDate(p.due_date, { day: 'numeric', month: 'short' })}
          </span>
        </div>
      ))}
      {openTodos.map(renderTodo)}
      {doneTodos.length > 0 && (
        <div data-motion-id="done-bar" className={styles.doneBar}>
          <button
            type="button"
            className={ui.fold}
            aria-expanded={doneShown}
            onClick={() => setShowDone((v) => !v)}
          >
            <ChevronRightIcon fontSize="small" />
            Виконані ({doneTodos.length})
          </button>
          {canEdit && doneShown && section.modal && (
            <button type="button" className={ui.fold} onClick={deleteDone}>
              Видалити виконані
            </button>
          )}
        </div>
      )}
      {doneShown && doneTodos.map(renderTodo)}
      {isLoading ? (
        <p className={sharedStyles.emptyMsg}>Завантаження задач…</p>
      ) : (
        visibleTodos.length === 0 &&
        calendarProjects.length === 0 && (
          <p className={sharedStyles.emptyMsg}>
            {allTodos.length === 0
              ? 'Плани ще не складені. Додай першу задачу.'
              : 'Нічого не знайдено.'}
          </p>
        )
      )}
    </>
  )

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
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          <SectionHeading
            icon={<CheckCircleOutlineIcon fontSize="small" />}
            title="Задачі"
            count={`${doneAll}/${allTodos.length}`}
          />
          <div className={sharedStyles.sectionActions}>
            {section.modal && (
              <div className={sharedStyles.viewSwitch} role="group" aria-label="Режим відображення">
                <button
                  type="button"
                  aria-pressed={viewMode === 'list'}
                  className={sharedStyles.viewBtn}
                  onClick={() => setViewMode('list')}
                >
                  Список
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'calendar'}
                  className={sharedStyles.viewBtn}
                  onClick={() => setViewMode('calendar')}
                >
                  Календар
                </button>
              </div>
            )}
            <SectionExpandButton />
          </div>
        </div>

        {section.modal && viewMode === 'list' && (
          <FilterBar
            search={search}
            onSearch={setSearch}
            placeholder="Знайти задачу"
            active={[projectFilter, priorityFilter].filter(Boolean).length}
          >
            <FilterSelect
              label="Проєкт"
              allLabel="Усі проєкти"
              value={projectFilter}
              onChange={setProjectFilter}
              options={[['none', 'Без проєкту'], ...projects.map((p) => [String(p.id), p.title])]}
            />
            <FilterSelect
              label="Пріоритет"
              allLabel="Будь-який пріоритет"
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={Object.entries(priorities).map(([v, [, label]]) => [v, label])}
            />
          </FilterBar>
        )}
      </WindowHead>

      {section.modal && panel.editor ? (
        <SplitView
          picked
          onBack={panel.reset}
          list={
            <div ref={listRef} className={styles.todoList}>
              {rows}
            </div>
          }
          detail={editor(panel.reset)}
        />
      ) : (
        // Свій key на кожен вигляд: рядки списку не мають догоряти поверх календаря
        <div
          key={section.modal ? viewMode : 'board'}
          ref={listRef}
          className={`${sharedStyles.body} ${styles.todoList}`}
        >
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
          {rows}
        </div>
      )}

      {!section.modal && panel.editor && (
        <ItemWindow ariaLabel="Задача" onClose={panel.reset}>
          {({ close }) => editor(close)}
        </ItemWindow>
      )}
    </div>
  )
}
