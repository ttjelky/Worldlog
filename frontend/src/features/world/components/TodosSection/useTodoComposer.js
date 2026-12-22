import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { todayLocal, tomorrowLocal } from '../../../../shared/utils/dates'

// Стан і логіка рядка «Нова задача…» (у дусі Apple Reminders).
export function useTodoComposer({ worldId, viewMode, dateFilter }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [quickTitle, setQuickTitle] = useState('')
  const [quickPriority, setQuickPriority] = useState('medium')
  const [quickDueDate, setQuickDueDate] = useState('')
  const [composerFocused, setComposerFocused] = useState(false)
  const [dueAnchor, setDueAnchor] = useState(null)
  const [priorityAnchor, setPriorityAnchor] = useState(null)
  const composerRef = useRef(null)
  const titleInputRef = useRef(null)

  const todosKey = queryKeys.todos(worldId)
  const worldKey = queryKeys.world(worldId)
  const localToday = todayLocal()
  const localTomorrow = tomorrowLocal()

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
      notify(
        data?.title?.[0] || data?.due_date?.[0] || data?.detail || 'Не вдалося додати завдання',
      )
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

  return {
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
    isAdding: quickAddMutation.isPending,
  }
}
