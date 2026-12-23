import EditorForm, { ChoiceChips, RichField, TitleInput } from '../shared/EditorForm'
import { useFormState } from '../shared/useFormState'
import ui from '../shared/window.module.css'
import { cleanTodoPayload, priorities } from './todoMeta'

export default function TodoEditor({
  worldId,
  accent,
  initial,
  saving,
  projects,
  players,
  onSave,
  onCancel,
}) {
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
    <EditorForm
      accent={accent}
      heading="Редагування задачі"
      isNew={false}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      canSave={Boolean(form.title.trim())}
      saving={saving}
      onSave={() => onSave(cleanTodoPayload(form))}
      onCancel={onCancel}
      title={
        <TitleInput
          label="Назва задачі"
          placeholder="Назва задачі"
          value={form.title}
          onChange={set('title')}
        />
      }
      fields={[
        {
          id: 'priority',
          label: 'Пріоритет',
          open: true,
          filled: form.priority !== 'medium',
          clear: clear({ priority: 'medium' }),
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
          filled: Boolean(form.project),
          clear: clear({ project: '' }),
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
          filled: Boolean(form.assigned_player),
          clear: clear({ assigned_player: '' }),
          render: () =>
            select(
              'assigned_player',
              'Виконавець',
              'Не призначено',
              players.map((p) => [p.id, p.nickname]),
            ),
        },
        {
          id: 'description',
          label: 'Опис',
          filled: Boolean(form.description),
          clear: clear({ description: '' }),
          render: () => (
            <RichField
              worldId={worldId}
              label="Опис задачі"
              value={form.description}
              onChange={set('description')}
              placeholder="Подробиці, матеріали, координати…"
            />
          ),
        },
      ]}
    />
  )
}
