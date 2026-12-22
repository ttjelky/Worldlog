import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { IconButton } from '@mui/material'
import CheckIcon from '@mui/icons-material/Check'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Search as SearchIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFlipList } from '../../../../shared/hooks/useFlipList'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/expandableCardContext'
import RelationshipButton from '../shared/RelationshipButton'
import LocationBadgeText from '../shared/LocationBadgeText'
import { calcStatus, statusColors, statusLabels } from './projectMeta'
import ProjectTodoAdd from './ProjectTodoAdd'
import ProjectTodoEditRow from './ProjectTodoEditRow'
import ProjectTodoRow from './ProjectTodoRow'
import styles from './ProjectsSection.module.css'

export default function ProjectDetails({
  project,
  worldId,
  locations,
  accent,
  canEdit,
  onEdit,
  onDelete,
}) {
  const qc = useQueryClient()
  const [newTodo, setNewTodo] = useState('')
  const [newPriority, setNewPriority] = useState('medium')
  const [newDue, setNewDue] = useState('')
  const [editingTodoId, setEditingTodoId] = useState(null)
  const [editTodoForm, setEditTodoForm] = useState({ title: '', priority: 'medium', due_date: '' })
  const [todoSearch, setTodoSearch] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)
  const [drag, setDrag] = useState(null)
  const listRef = useRef(null)
  const undo = useUndo()
  const { notify } = useFeedback()
  const { full: isFullScreen } = useExpandableCard()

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
  const dndEnabled = canEdit && !q
  const snapshotTodoRects = useFlipList(listRef, [todos])

  const addTodo = useMutation({
    mutationFn: ({ title, priority, due_date }) =>
      api.post(`/worlds/${worldId}/todos/`, {
        project: project.id,
        title,
        priority,
        due_date,
      }),
    onSuccess: () => {
      setNewTodo('')
      invalidateAll()
    },
    onError: () => notify('Не вдалося додати завдання'),
  })

  const updateTodo = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/worlds/${worldId}/todos/${id}/`, payload),
    onSuccess: () => {
      setEditingTodoId(null)
      invalidateAll()
    },
    onError: () => notify('Не вдалося оновити завдання'),
  })

  const toggleTodo = useMutation({
    mutationFn: ({ id, is_done }) =>
      api.patch(`/worlds/${worldId}/todos/${id}/`, { is_done: !is_done }),
    onMutate: async ({ id, is_done }) => {
      const next = !is_done
      await qc.cancelQueries({ queryKey: todosKey })
      await qc.cancelQueries({ queryKey: projectsKey })
      const prevTodos = qc.getQueryData(todosKey)
      const prevProjects = qc.getQueryData(projectsKey)
      qc.setQueryData(todosKey, (old) =>
        (old ?? []).map((x) => (x.id === id ? { ...x, is_done: next } : x)),
      )
      qc.setQueryData(projectsKey, (old) =>
        (old ?? []).map((p) => {
          if (p.id !== project.id) return p
          const total = p.todos_count ?? 0
          const done = Math.max(0, (p.todos_done ?? 0) + (next ? 1 : -1))
          return { ...p, todos_done: done, progress: total ? Math.round((done / total) * 100) : 0 }
        }),
      )
      return { prevTodos, prevProjects }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevTodos) qc.setQueryData(todosKey, ctx.prevTodos)
      if (ctx?.prevProjects) qc.setQueryData(projectsKey, ctx.prevProjects)
      notify('Не вдалося оновити завдання')
    },
    onSettled: invalidateAll,
  })

  const deleteTodo = (id) => {
    const t = todos.find((x) => x.id === id)
    undo.deleteItem({
      id,
      url: `/worlds/${worldId}/todos/${id}/`,
      queryKeys: [todosKey, projectsKey, worldKey],
      message: `Завдання «${t?.title || 'завдання'}» видалено`,
      nouns: ['завдання', 'завдання', 'завдань'],
    })
  }

  const handleAddTodo = () => {
    const title = newTodo.trim()
    if (!title || addTodo.isPending) return
    addTodo.mutate({ title, priority: newPriority, due_date: newDue || null })
  }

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
      notify('Не вдалося оновити завдання')
    } finally {
      setBulkBusy(false)
      invalidateAll()
    }
  }

  const deleteDone = () => {
    todos.filter((t) => t.is_done).forEach((t) => deleteTodo(t.id))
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
      notify('Не вдалося змінити порядок завдань')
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
    snapshotTodoRects()
    moveTodo(sourceId, targetId)
  }

  const onTodoDropEnd = (e) => {
    e.preventDefault()
    if (!drag || !dndEnabled) return
    const sourceId = drag.id
    setDrag(null)
    snapshotTodoRects()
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

  const startTodoEdit = (t) => {
    setEditingTodoId(t.id)
    setEditTodoForm({
      title: t.title || '',
      priority: t.priority || 'medium',
      due_date: t.due_date || '',
    })
  }

  const saveTodoEdit = (id) =>
    updateTodo.mutate({
      id,
      payload: {
        title: editTodoForm.title.trim(),
        priority: editTodoForm.priority,
        due_date: editTodoForm.due_date || null,
      },
    })

  const doneCount = todos.filter((t) => t.is_done).length
  const progress = todos.length ? Math.round((doneCount / todos.length) * 100) : 0
  const status = calcStatus(todos.length, doneCount)
  const projectOverdue =
    project.due_date && status !== 'completed' && isOverdueDate(project.due_date)

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <div className={styles.detailsHead}>
        <h3 className={styles.detailsTitle}>
          <LocationBadgeText text={project.title} worldId={worldId} locations={locations} />
          <span
            className={styles.statusBadge}
            style={{ background: statusColors[status] + '33', color: statusColors[status] }}
          >
            {statusLabels[status]}
          </span>
        </h3>
        {project.due_date && (
          <span
            className={`${styles.dueChip} ${projectOverdue ? styles.dueOverdue : ''}`}
            title={projectOverdue ? 'Прострочено' : `Дедлайн: ${formatLocalDate(project.due_date)}`}
          >
            {projectOverdue ? 'Прострочено · ' : 'Дедлайн: '}
            {formatLocalDate(project.due_date)}
          </span>
        )}
      </div>

      {project.description && (
        <p className={styles.detailsDesc}>
          <LocationBadgeText
            text={project.description}
            worldId={worldId}
            locations={locations}
            small
          />
        </p>
      )}

      {todos.length > 0 ? (
        <div className={styles.detailsProgress}>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: `${progress}%` }} />
          </div>
          <span className={styles.progressText}>
            {doneCount} із {todos.length} завдань ({progress}%)
          </span>
        </div>
      ) : (
        <p className={styles.noTodos}>Завдань ще немає</p>
      )}

      <div className={styles.todosSection}>
        {canEdit && (
          <ProjectTodoAdd
            title={newTodo}
            setTitle={setNewTodo}
            priority={newPriority}
            setPriority={setNewPriority}
            due={newDue}
            setDue={setNewDue}
            saving={addTodo.isPending}
            onAdd={handleAddTodo}
          />
        )}

        {todos.length > 0 && (
          <div className={styles.todoTools}>
            {todos.length >= 4 && (
              <div className={styles.toolSearchWrap}>
                <SearchIcon className={sharedStyles.searchIcon} aria-hidden="true" />
                <input
                  type="search"
                  className={styles.toolSearch}
                  placeholder="Знайти завдання…"
                  aria-label="Пошук завдання в проєкті"
                  value={todoSearch}
                  onChange={(e) => setTodoSearch(e.target.value)}
                />
              </div>
            )}
            {canEdit && (
              <>
                <button
                  type="button"
                  className={styles.toolBtn}
                  onClick={toggleAll}
                  disabled={bulkBusy}
                >
                  {allDone ? 'Зняти всі' : 'Позначити всі'}
                </button>
                {doneCount > 0 && (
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
              </>
            )}
          </div>
        )}

        <div
          ref={listRef}
          className={`${styles.todoList} ${isFullScreen ? styles.todoListTwoCol : ''}`}
          onDragOver={dndEnabled ? (e) => e.preventDefault() : undefined}
          onDrop={dndEnabled ? onTodoDropEnd : undefined}
        >
          {visibleTodos.map((t) =>
            editingTodoId === t.id && canEdit ? (
              <ProjectTodoEditRow
                key={t.id}
                form={editTodoForm}
                setForm={setEditTodoForm}
                saving={updateTodo.isPending}
                onSave={() => saveTodoEdit(t.id)}
                onCancel={() => setEditingTodoId(null)}
              />
            ) : (
              <ProjectTodoRow
                key={t.id}
                todo={t}
                worldId={worldId}
                locations={locations}
                canEdit={canEdit}
                dnd={dnd}
                onToggle={() => toggleTodo.mutate({ id: t.id, is_done: t.is_done })}
                onEdit={() => startTodoEdit(t)}
                onDelete={() => deleteTodo(t.id)}
              />
            ),
          )}
          {todos.length > 0 && visibleTodos.length === 0 && (
            <p className={styles.noTodos}>Нічого не знайдено.</p>
          )}
        </div>
      </div>

      <div className={styles.detailsFooter}>
        <div className={styles.actionBtns}>
          <RelationshipButton
            worldId={worldId}
            sourceType="project"
            sourceId={project.id}
            name={project.title}
            accent={accent}
            canEdit={canEdit}
            className={styles.actionBtn}
          />
          {canEdit && (
            <>
              <IconButton
                className={styles.actionBtn}
                aria-label="Редагувати проєкт"
                onClick={onEdit}
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton
                className={styles.actionBtn}
                aria-label="Видалити проєкт"
                onClick={onDelete}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
