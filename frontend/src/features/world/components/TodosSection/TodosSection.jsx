import { useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import CalendarTodayIcon from '@mui/icons-material/CalendarTodayOutlined'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import { CheckCircleOutline as CheckCircleOutlineIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { formatLocalDate, todayLocal } from '../../../../shared/utils/dates'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { useSettling } from '../shared/useSettling'
import { useExpandableCard } from '../shared/expandableCardContext'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import TodoCalendar from './TodoCalendar'
import TodoComposer from './TodoComposer'
import TodoDetails from './TodoDetails'
import TodoRow from './TodoRow'
import { useTodoActions } from './useTodoActions'
import { useTodoCardHeight } from './useTodoCardHeight'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import { ItemWindow } from '../shared/ExpandableCard'
import SplitView from '../shared/SplitView'
import { openItem, useOpenItem } from '../shared/openItem'
import { TextFocusContext } from '../shared/textFocusContext'
import { useItemPanel } from '../shared/useItemPanel'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import { useLocations } from '../shared/locationData'
import styles from './TodosSection.module.css'
import { priorities, startOfMonth } from './todoMeta'

export default function TodosSection({ worldId, accent, userRole }) {
  const section = useExpandableCard()
  const panel = useItemPanel()
  useOpenItem(['todo'], panel.view)
  const [viewMode, setViewMode] = useState('list') // 'list' | 'calendar'
  const [projectFilter, setProjectFilter] = useState(null) // null | 'none' | id проєкту
  const [priorityFilter, setPriorityFilter] = useState(null)
  const [dateFilter, setDateFilter] = useState(null) // null | 'YYYY-MM-DD'
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [search, setSearch] = useState('')
  const canEdit = userRole && userRole !== 'viewer'

  const todosKey = queryKeys.todos(worldId)
  const projectsKey = queryKeys.projects(worldId)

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
  const { toggle, remove } = useTodoActions(worldId)

  const deleteDone = () => {
    doneTodos.forEach(remove)
  }

  const [composerExpanded, setComposerExpanded] = useState(false)
  const { cardRef, lockedCardHeight, lockCardHeight } = useTodoCardHeight({
    isModal: section.modal,
    isLoading,
    itemCount: openTodos.length + (doneShown ? doneTodos.length : 0),
    composerExpanded,
  })

  const doneAll = allTodos.filter((t) => t.is_done).length

  const viewed = allTodos.find((t) => t.id === panel.viewId) || null
  // Щойно видалену задачу ще видно, поки її вікно згасає
  const lastViewed = useRef(null)
  if (viewed) lastViewed.current = viewed
  const details = (todo, onClose) => (
    <TextFocusContext.Provider value={panel.focusText}>
      <TodoDetails
        key={todo.id}
        todo={todo}
        worldId={worldId}
        accent={accent}
        canEdit={canEdit}
        onClose={onClose}
      />
    </TextFocusContext.Provider>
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
        toggle(todo)
      }}
      selected={section.modal && t.id === panel.viewId}
      onOpen={() => panel.view(t.id)}
      onDelete={remove}
    />
  )

  const rows = (
    <>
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
      {canEdit && (
        <TodoComposer
          worldId={worldId}
          accent={accent}
          fallbackDue={viewMode === 'calendar' ? dateFilter || todayLocal() : null}
          onOpen={panel.openCreated}
          onFocus={lockCardHeight}
          onExpandedChange={setComposerExpanded}
        />
      )}
      {calendarProjects.map((p) => (
        <button
          key={`proj-${p.id}`}
          type="button"
          data-motion-id={`proj-${p.id}`}
          className={styles.projectDueRow}
          onClick={() => {
            if (openItem('project', p.id)) section.close()
          }}
        >
          <FolderOutlinedIcon fontSize="small" />
          <span className={styles.projectDueTitle}>Проєкт: {p.title}</span>
          <span className={styles.dueChip}>
            <CalendarTodayIcon sx={{ fontSize: 12 }} />
            {formatLocalDate(p.due_date, { day: 'numeric', month: 'short' })}
          </span>
        </button>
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
              ? `Плани ще не складені.${canEdit ? ' Додай першу задачу.' : ''}`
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
              allLabel="Усі пріоритети"
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={Object.entries(priorities).map(([v, [, label]]) => [v, label])}
            />
          </FilterBar>
        )}
      </WindowHead>

      {section.modal && viewed ? (
        <SplitView
          picked
          onBack={panel.reset}
          list={
            <div ref={listRef} className={styles.todoList}>
              {rows}
            </div>
          }
          detail={details(viewed, panel.reset)}
        />
      ) : (
        // Свій key на кожен вигляд: рядки списку не мають догоряти поверх календаря
        <div
          key={section.modal ? viewMode : 'board'}
          ref={listRef}
          className={`${sharedStyles.body} ${styles.todoList}`}
        >
          {rows}
        </div>
      )}

      {!section.modal && panel.viewId !== null && (
        <ItemWindow ariaLabel="Задача" onClose={panel.reset}>
          {({ close }) => lastViewed.current && details(viewed || lastViewed.current, close)}
        </ItemWindow>
      )}
    </div>
  )
}
