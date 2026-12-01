import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Checkbox, IconButton } from '@mui/material'
import CheckIcon from '@mui/icons-material/Check'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Add as AddIcon, DragIndicator as DragIndicatorIcon, Search as SearchIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFlipList } from '../../../../shared/hooks/useFlipList'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/ExpandableCard'
import RelationshipButton from '../shared/RelationshipButton'
import LocationBadgeText from '../shared/LocationBadgeText'
import { calcStatus, priorities, priorityCycle, statusColors, statusLabels } from './projectMeta'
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

  const doneCount = todos.filter((t) => t.is_done).length
  const progress = todos.length ? Math.round((doneCount / todos.length) * 100) : 0
  const status = calcStatus(todos.length, doneCount)
  const projectOverdue = project.due_date && status !== 'completed' && isOverdueDate(project.due_date)
  const [prioDot, prioLabel] = priorities[newPriority] || priorities.medium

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
          <LocationBadgeText text={project.description} worldId={worldId} locations={locations} small />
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
          <div className={styles.todoAdd}>
            <input
              type="text"
              className={styles.quickInput}
              placeholder="Нове завдання…"
              aria-label="Нове завдання"
              value={newTodo}
              onChange={(e) => setNewTodo(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
            />
            <button
              type="button"
              className={styles.priorityCycle}
              title={`Пріоритет: ${prioLabel} (натисни, щоб змінити)`}
              aria-label={`Пріоритет нового завдання: ${prioLabel}`}
              onClick={() =>
                setNewPriority(
                  priorityCycle[(priorityCycle.indexOf(newPriority) + 1) % priorityCycle.length],
                )
              }
            >
              <span className={styles.priorityDot} style={{ background: prioDot }} />
              {prioLabel}
            </button>
            <input
              type="date"
              className={styles.quickDue}
              aria-label="Дедлайн нового завдання"
              title="Дедлайн нового завдання"
              value={newDue}
              onChange={(e) => setNewDue(e.target.value)}
            />
            <IconButton
              className={styles.todoAddBtn}
              onClick={handleAddTodo}
              disabled={!newTodo.trim() || addTodo.isPending}
              aria-label="Додати завдання"
            >
              <AddIcon fontSize="small" />
            </IconButton>
          </div>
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
          {visibleTodos.map((t) => {
            const [dot, label] = priorities[t.priority] || priorities.medium
            const showPriority = t.priority && t.priority !== 'medium'
            const overdue = !t.is_done && isOverdueDate(t.due_date)
            const toggle = () => toggleTodo.mutate({ id: t.id, is_done: t.is_done })
            if (editingTodoId === t.id && canEdit) {
              return (
                <div
                  key={t.id}
                  className={styles.todoAdd}
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="text"
                    className={styles.quickInput}
                    value={editTodoForm.title}
                    onChange={(e) => setEditTodoForm((f) => ({ ...f, title: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && editTodoForm.title.trim()) {
                        updateTodo.mutate({
                          id: t.id,
                          payload: {
                            title: editTodoForm.title.trim(),
                            priority: editTodoForm.priority,
                            due_date: editTodoForm.due_date || null,
                          },
                        })
                      } else if (e.key === 'Escape') {
                        setEditingTodoId(null)
                      }
                    }}
                    autoFocus
                    aria-label="Назва завдання"
                  />
                  <button
                    type="button"
                    className={styles.priorityCycle}
                    onClick={() =>
                      setEditTodoForm((f) => ({
                        ...f,
                        priority:
                          priorityCycle[
                            (priorityCycle.indexOf(f.priority) + 1) % priorityCycle.length
                          ],
                      }))
                    }
                  >
                    {(priorities[editTodoForm.priority] || priorities.medium)[1]}
                  </button>
                  <input
                    type="date"
                    className={styles.quickDue}
                    value={editTodoForm.due_date}
                    onChange={(e) => setEditTodoForm((f) => ({ ...f, due_date: e.target.value }))}
                    aria-label="Дедлайн завдання"
                  />
                  <IconButton
                    size="small"
                    className={styles.todoAddBtn}
                    disabled={!editTodoForm.title.trim() || updateTodo.isPending}
                    aria-label="Зберегти завдання"
                    onClick={() =>
                      updateTodo.mutate({
                        id: t.id,
                        payload: {
                          title: editTodoForm.title.trim(),
                          priority: editTodoForm.priority,
                          due_date: editTodoForm.due_date || null,
                        },
                      })
                    }
                  >
                    <CheckIcon fontSize="small" />
                  </IconButton>
                </div>
              )
            }
            return (
              <div
                key={t.id}
                data-slot-id={t.id}
                className={`${styles.todoItem} ${t.is_done ? styles.todoItemDone : ''} ${
                  drag?.id === t.id ? styles.todoDragging : ''
                } ${drag?.over === t.id ? styles.todoDragOver : ''}`}
                draggable={dndEnabled}
                onDragStart={dndEnabled ? (e) => onTodoDragStart(e, t.id) : undefined}
                onDragOver={dndEnabled ? (e) => onTodoDragOver(e, t.id) : undefined}
                onDrop={dndEnabled ? (e) => onTodoDrop(e, t.id) : undefined}
                onDragEnd={() => setDrag(null)}
                onClick={canEdit ? toggle : undefined}
                style={canEdit ? { cursor: 'pointer' } : undefined}
                role={canEdit ? 'checkbox' : undefined}
                aria-checked={canEdit ? t.is_done : undefined}
                tabIndex={canEdit ? 0 : undefined}
                onKeyDown={
                  canEdit
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          toggle()
                        }
                      }
                    : undefined
                }
              >
                {dndEnabled && (
                  <DragIndicatorIcon className={styles.dragHandle} aria-hidden="true" />
                )}
                <Checkbox
                  checked={t.is_done}
                  onClick={(e) => e.stopPropagation()}
                  onChange={canEdit ? toggle : undefined}
                  disabled={!canEdit}
                  size="small"
                  className={styles.todoCheckbox}
                />
                <div className={styles.todoMain}>
                  <span className={styles.todoTitle}>
                    <LocationBadgeText text={t.title} worldId={worldId} locations={locations} small />
                  </span>
                  {t.description && (
                    <span className={styles.todoMeta} style={{ opacity: 0.78 }}>
                      <LocationBadgeText text={t.description} worldId={worldId} locations={locations} small />
                    </span>
                  )}
                  {(showPriority || t.due_date || t.assigned_player_name) && (
                    <span className={styles.todoMeta}>
                      {showPriority && (
                        <span className={styles.miniChip}>
                          <span className={styles.miniDot} style={{ background: dot }} />
                          {label}
                        </span>
                      )}
                      {t.assigned_player_name && (
                        <span className={styles.miniChip}>@{t.assigned_player_name}</span>
                      )}
                      {t.due_date && (
                        <span
                          className={`${styles.miniChip} ${overdue ? styles.dueOverdue : ''}`}
                          title={
                            overdue
                              ? `Прострочено: ${formatLocalDate(t.due_date)}`
                              : formatLocalDate(t.due_date)
                          }
                        >
                          {formatLocalDate(t.due_date, { day: 'numeric', month: 'short' })}
                        </span>
                      )}
                    </span>
                  )}
                </div>
                {canEdit && (
                  <>
                    <IconButton
                      size="small"
                      className={styles.todoDelete}
                      aria-label="Редагувати завдання"
                      onClick={(e) => {
                        e.stopPropagation()
                        setEditingTodoId(t.id)
                        setEditTodoForm({
                          title: t.title || '',
                          priority: t.priority || 'medium',
                          due_date: t.due_date || '',
                        })
                      }}
                    >
                      <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      className={styles.todoDelete}
                      aria-label="Видалити завдання"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteTodo(t.id)
                      }}
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </>
                )}
              </div>
            )
          })}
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
              <IconButton className={styles.actionBtn} aria-label="Редагувати проєкт" onClick={onEdit}>
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton className={styles.actionBtn} aria-label="Видалити проєкт" onClick={onDelete}>
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
