import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import CheckIcon from '@mui/icons-material/Check'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import FilterBar from '../shared/FilterBar'
import { ItemFooter } from '../shared/ItemActions'
import { useSettling } from '../shared/useSettling'
import RelationshipList from '../shared/RelationshipList'
import LocationBadgeText from '../shared/LocationBadgeText'
import { calcStatus, statusLabels } from './projectMeta'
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
  const [showDone, setShowDone] = useState(false)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [drag, setDrag] = useState(null)
  const listRef = useRef(null)
  const undo = useUndo()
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
    onError: () => notify('Не вдалося додати задачу'),
  })

  const updateTodo = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/worlds/${worldId}/todos/${id}/`, payload),
    onSuccess: () => {
      setEditingTodoId(null)
      invalidateAll()
    },
    onError: () => notify('Не вдалося оновити задачу'),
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
      notify('Не вдалося оновити задачу')
    },
    onSettled: invalidateAll,
  })

  const deleteTodo = (id) => {
    const t = todos.find((x) => x.id === id)
    undo.deleteItem({
      id,
      url: `/worlds/${worldId}/todos/${id}/`,
      queryKeys: [todosKey, projectsKey, worldKey],
      message: `Задачу «${t?.title || ''}» видалено`,
      nouns: ['задача', 'задачі', 'задач'],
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
      notify('Не вдалося оновити задачу')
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

  const renderTodo = (t) =>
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
        onToggle={() => {
          settle(t.id, !t.is_done)
          toggleTodo.mutate({ id: t.id, is_done: t.is_done })
        }}
        onEdit={() => startTodoEdit(t)}
        onDelete={() => deleteTodo(t.id)}
      />
    )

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
            <LocationBadgeText text={project.title} worldId={worldId} locations={locations} />
          </h3>
        </div>
      </div>

      {project.description && (
        <p className={ui.text}>
          <LocationBadgeText text={project.description} worldId={worldId} locations={locations} />
        </p>
      )}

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
      />

      {canEdit && (
        <ItemFooter
          onEdit={onEdit}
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
    </div>
  )
}
