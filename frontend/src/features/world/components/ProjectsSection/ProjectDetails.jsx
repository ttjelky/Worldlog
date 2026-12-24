import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import CheckIcon from '@mui/icons-material/Check'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import FilterBar from '../shared/FilterBar'
import { ItemWindow } from '../shared/ExpandableCard'
import { ItemFooter } from '../shared/ItemActions'
import { useSettling } from '../shared/useSettling'
import RelationshipList from '../shared/RelationshipList'
import { InlineText, InlineTitle } from '../shared/InlineEdit'
import { TextFocusContext } from '../shared/textFocusContext'
import TodoComposer from '../TodosSection/TodoComposer'
import TodoDetails from '../TodosSection/TodoDetails'
import { useTodoActions } from '../TodosSection/useTodoActions'
import { calcStatus, statusLabels } from './projectMeta'
import ProjectTodoRow from './ProjectTodoRow'
import styles from './ProjectsSection.module.css'

export default function ProjectDetails({
  project,
  worldId,
  locations,
  accent,
  canEdit,
  fields,
  onPatch,
  onDelete,
}) {
  const [linking, setLinking] = useState(false)
  const qc = useQueryClient()
  const [todoSearch, setTodoSearch] = useState('')
  const [showDone, setShowDone] = useState(false)
  // { id, focus } — відкрита задача; у щойно створеній курсор одразу в тексті
  const [opened, setOpened] = useState(null)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [drag, setDrag] = useState(null)
  const listRef = useRef(null)
  const { toggle, remove } = useTodoActions(worldId)
  const { notify } = useFeedback()

  const todosKey = queryKeys.todos(worldId)
  const projectsKey = queryKeys.projects(worldId)
  const worldKey = queryKeys.world(worldId)
  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: todosKey })
    qc.invalidateQueries({ queryKey: projectsKey })
    qc.invalidateQueries({ queryKey: worldKey })
  }

  const { data: allTodos = [] } = useQuery({
    queryKey: todosKey,
    queryFn: () => api.get(`/worlds/${worldId}/todos/`).then((r) => r.data),
  })
  const todos = allTodos.filter((t) => String(t.project) === String(project.id))
  const sortedTodos = [...todos].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || b.id - a.id)
  const q = todoSearch.trim().toLowerCase()
  const visibleTodos = q
    ? sortedTodos.filter((t) => (t.title || '').toLowerCase().includes(q))
    : sortedTodos
  const { isDone, settle } = useSettling()
  const openTodos = visibleTodos.filter((t) => !isDone(t))
  const doneTodos = visibleTodos.filter(isDone)
  // Пошук шукає і серед виконаних
  const doneShown = showDone || q !== ''
  const dndEnabled = canEdit && !q
  useListMotion(listRef)

  const allDone = todos.length > 0 && todos.every((t) => t.is_done)
  const toggleAll = async () => {
    if (bulkBusy || todos.length === 0) return
    const target = !allDone
    setBulkBusy(true)
    try {
      await api.post(`/worlds/${worldId}/todos/bulk-toggle/`, {
        project: project.id,
        is_done: target,
      })
    } catch {
      notify('Не вдалося оновити задачу')
    } finally {
      setBulkBusy(false)
      invalidateAll()
    }
  }

  const deleteDone = () => {
    todos.filter((t) => t.is_done).forEach(remove)
  }

  const moveTodo = async (fromId, toId) => {
    const ids = sortedTodos.map((t) => t.id)
    const from = ids.indexOf(fromId)
    if (from === -1) return
    ids.splice(from, 1)
    const to = toId == null ? ids.length : ids.indexOf(toId)
    if (to === -1) return
    ids.splice(to, 0, fromId)
    if (ids.join(',') === sortedTodos.map((t) => t.id).join(',')) return
    const prev = qc.getQueryData(todosKey)
    qc.setQueryData(todosKey, (old) =>
      (old ?? []).map((t) => {
        const i = ids.indexOf(t.id)
        return i === -1 ? t : { ...t, order: i }
      }),
    )
    try {
      await api.post(`/worlds/${worldId}/todos/reorder/`, { project: project.id, ids })
    } catch {
      if (prev) qc.setQueryData(todosKey, prev)
      notify('Не вдалося змінити порядок задач')
    } finally {
      invalidateAll()
    }
  }

  const onTodoDragStart = (e, id) => {
    if (!dndEnabled) return
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(id))
    requestAnimationFrame(() => setDrag({ id }))
  }

  const onTodoDragOver = (e, id) => {
    if (!drag || !dndEnabled) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDrag((d) => (d && d.over !== id ? { ...d, over: id } : d))
  }

  const onTodoDrop = (e, targetId) => {
    e.preventDefault()
    e.stopPropagation()
    if (!drag || !dndEnabled) return
    const sourceId = drag.id
    setDrag(null)
    if (sourceId === targetId) return
    moveTodo(sourceId, targetId)
  }

  const onTodoDropEnd = (e) => {
    e.preventDefault()
    if (!drag || !dndEnabled) return
    const sourceId = drag.id
    setDrag(null)
    moveTodo(sourceId, null)
  }

  const dnd = {
    enabled: dndEnabled,
    drag,
    onDragStart: onTodoDragStart,
    onDragOver: onTodoDragOver,
    onDrop: onTodoDrop,
    onDragEnd: () => setDrag(null),
  }

  const doneCount = todos.filter((t) => t.is_done).length
  const progress = todos.length ? Math.round((doneCount / todos.length) * 100) : 0
  const status = calcStatus(todos.length, doneCount)
  const projectOverdue =
    project.due_date && status !== 'completed' && isOverdueDate(project.due_date)

  const renderTodo = (t) => (
    <ProjectTodoRow
      key={t.id}
      todo={t}
      worldId={worldId}
      locations={locations}
      canEdit={canEdit}
      dnd={dnd}
      onOpen={() => setOpened({ id: t.id, focus: false })}
      onToggle={() => {
        settle(t.id, !t.is_done)
        toggle(t)
      }}
      onDelete={() => remove(t)}
    />
  )
  const openTodo = todos.find((t) => t.id === opened?.id)

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={ui.head}>
        <div>
          <p className={ui.kicker}>
            {statusLabels[status]}
            {project.due_date && status !== 'completed' && (
              <span className={projectOverdue ? ui.error : undefined}>
                {projectOverdue ? ', прострочено: ' : ', до '}
                {formatLocalDate(project.due_date)}
              </span>
            )}
          </p>
          <h3 className={ui.title}>
            <InlineTitle
              label="Назва проєкту"
              value={project.title}
              worldId={worldId}
              locations={locations}
              onSave={canEdit && ((title) => onPatch({ title }))}
            />
          </h3>
        </div>
      </div>

      <InlineText
        label="Опис проєкту"
        value={project.description}
        worldId={worldId}
        locations={locations}
        placeholder="Що будуємо й навіщо…"
        onSave={canEdit && ((description) => onPatch({ description }))}
      />

      <div className={styles.todosSection}>
        <div className={styles.todosHead}>
          <h4 className={ui.label}>Задачі</h4>
          {todos.length > 0 && (
            <span className={ui.hint}>
              {doneCount} з {todos.length}
            </span>
          )}
        </div>
        {todos.length > 0 && (
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: `${progress}%` }} />
          </div>
        )}
        {canEdit && (
          <TodoComposer
            worldId={worldId}
            accent={accent}
            projectId={project.id}
            onOpen={(id) => setOpened({ id, focus: true })}
          />
        )}
        {todos.length >= 8 && (
          <FilterBar
            search={todoSearch}
            onSearch={setTodoSearch}
            placeholder="Знайти задачу в проєкті"
          />
        )}

        <div
          ref={listRef}
          className={styles.todoList}
          onDragOver={dndEnabled ? (e) => e.preventDefault() : undefined}
          onDrop={dndEnabled ? onTodoDropEnd : undefined}
        >
          {openTodos.map(renderTodo)}
          {doneTodos.length > 0 && (
            <button
              data-motion-id="done-bar"
              type="button"
              className={`${ui.fold} ${styles.doneFold}`}
              aria-expanded={doneShown}
              onClick={() => setShowDone((v) => !v)}
            >
              <ChevronRightIcon fontSize="small" />
              Виконані ({doneTodos.length})
            </button>
          )}
          {doneShown && doneTodos.map(renderTodo)}
          {todos.length > 0 && visibleTodos.length === 0 && (
            <p className={ui.hint}>Нічого не знайдено.</p>
          )}
        </div>
      </div>

      <RelationshipList
        worldId={worldId}
        sourceType="project"
        sourceId={project.id}
        accent={accent}
        canEdit={canEdit}
        adding={linking}
        onAddingChange={setLinking}
      />

      {canEdit && (
        <ItemFooter
          fields={fields}
          onLink={() => setLinking(true)}
          fieldsLabel="Дедлайн"
          menu={[
            ...(todos.length > 0
              ? [
                  {
                    label: allDone ? 'Зняти всі позначки' : 'Позначити всі виконаними',
                    icon: <CheckIcon fontSize="small" />,
                    onClick: toggleAll,
                    disabled: bulkBusy,
                  },
                ]
              : []),
            ...(doneCount > 0
              ? [
                  {
                    label: 'Видалити виконані задачі',
                    icon: <DeleteOutlinedIcon fontSize="small" />,
                    onClick: deleteDone,
                    danger: true,
                  },
                ]
              : []),
            {
              label: 'Видалити проєкт',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: onDelete,
              danger: true,
            },
          ]}
        />
      )}

      {openTodo && (
        <ItemWindow ariaLabel="Задача" onClose={() => setOpened(null)}>
          {({ close }) => (
            <TextFocusContext.Provider value={opened.focus}>
              <TodoDetails
                todo={openTodo}
                worldId={worldId}
                accent={accent}
                canEdit={canEdit}
                onClose={close}
              />
            </TextFocusContext.Provider>
          )}
        </ItemWindow>
      )}
    </div>
  )
}
