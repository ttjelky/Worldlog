import { Checkbox } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { shiftedLocal, todayLocal } from '../../../../shared/utils/dates'
import { cacheCreated } from '../shared/cacheCreated'
import InlineAdd from '../shared/InlineAdd'
import { InlineChoice, InlineDate } from '../shared/InlinePicker'
import styles from './TodosSection.module.css'
import { priorities } from './todoMeta'

const defaults = { priority: 'medium', due_date: '' }
const priorityOptions = Object.entries(priorities).map(([v, [color, label]]) => [v, label, color])

// fallbackDue — день, відкритий у календарі: задача без дедлайну лягає на нього
// projectId   — проєкт, у який додають
export default function TodoComposer({
  worldId,
  accent,
  fallbackDue = null,
  projectId = null,
  onOpen,
  onFocus,
  onExpandedChange,
}) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: ({ title, priority, due_date }) =>
      api.post(`/worlds/${worldId}/todos/`, {
        title,
        description: '',
        priority,
        due_date: due_date || fallbackDue,
        is_done: false,
        ...(projectId && { project: projectId }),
      }),
    onSuccess: ({ data }) => {
      cacheCreated(qc, queryKeys.todos(worldId), data)
      qc.invalidateQueries({ queryKey: queryKeys.todos(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.projects(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (e) => {
      const data = e.response?.data
      notify(data?.title?.[0] || data?.due_date?.[0] || data?.detail || 'Не вдалося додати задачу')
    },
  })

  return (
    <InlineAdd
      label="Нова задача"
      className={styles.composer}
      lead={
        <Checkbox
          className={`${styles.todoCheckbox} ${styles.composerCheckbox}`}
          checked={false}
          disabled
          size="small"
          aria-hidden="true"
          tabIndex={-1}
        />
      }
      defaults={defaults}
      options={({ values, set }) => (
        <>
          <InlineDate
            accent={accent}
            label="Обрати дедлайн"
            placeholder="Дедлайн"
            clearLabel="Прибрати дедлайн"
            value={values.due_date}
            active={Boolean(values.due_date)}
            presets={[
              [todayLocal(), 'Сьогодні'],
              [shiftedLocal(1), 'Завтра'],
              [shiftedLocal(7), 'Через тиждень'],
            ]}
            onChange={set('due_date')}
          />
          <InlineChoice
            accent={accent}
            label="Обрати пріоритет"
            value={values.priority}
            active={values.priority !== defaults.priority}
            options={priorityOptions}
            onChange={set('priority')}
          />
        </>
      )}
      saving={mutation.isPending}
      // Задачі самі тримають висоту картки (useTodoCardHeight)
      lockHeight={false}
      onAdd={(values, onDone) =>
        mutation.mutate(values, { onSuccess: ({ data }) => onDone(data?.id) })
      }
      onOpen={onOpen}
      onFocus={onFocus}
      onExpandedChange={onExpandedChange}
    />
  )
}
