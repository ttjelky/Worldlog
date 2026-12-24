import { ChoiceChips } from '../shared/EditorForm'
import FieldsPanel from '../shared/FieldsPanel'
import { useFormState } from '../shared/useFormState'
import ui from '../shared/window.module.css'
import { priorities } from './todoMeta'

export default function TodoFields({ initial, projects, players, onPatch }) {
  const { form, set, clear } = useFormState(initial)

  const select = (key, label, emptyLabel, options) => (
    <select
      className={ui.input}
      aria-label={label}
      value={form[key]}
      onChange={(e) => set(key)(e.target.value)}
    >
      <option value="">{emptyLabel}</option>
      {options.map(([id, name]) => (
        <option key={id} value={String(id)}>
          {name}
        </option>
      ))}
    </select>
  )

  return (
    <FieldsPanel
      payload={{
        priority: form.priority,
        due_date: form.due_date || null,
        project: Number(form.project) || null,
        assigned_player: Number(form.assigned_player) || null,
      }}
      onPatch={onPatch}
      fields={[
        {
          id: 'priority',
          label: 'Пріоритет',
          render: () => (
            <ChoiceChips
              label="Пріоритет"
              value={form.priority}
              onChange={set('priority')}
              options={Object.entries(priorities).map(([v, [color, label]]) => [v, label, color])}
            />
          ),
        },
        {
          id: 'due_date',
          label: 'Дедлайн',
          filled: Boolean(form.due_date),
          clear: clear({ due_date: '' }),
          reset: true,
          render: () => (
            <input
              type="date"
              className={ui.input}
              aria-label="Дедлайн"
              value={form.due_date}
              onChange={(e) => set('due_date')(e.target.value)}
            />
          ),
        },
        {
          id: 'project',
          label: 'Проєкт',
          render: () =>
            select(
              'project',
              'Проєкт',
              'Без проєкту',
              projects.map((p) => [p.id, p.title]),
            ),
        },
        {
          id: 'assigned_player',
          label: 'Виконавець',
          render: () =>
            select(
              'assigned_player',
              'Виконавець',
              'Не призначено',
              players.map((p) => [p.id, p.nickname]),
            ),
        },
      ]}
    />
  )
}
