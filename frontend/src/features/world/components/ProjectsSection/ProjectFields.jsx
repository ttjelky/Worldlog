import FieldsPanel from '../shared/FieldsPanel'
import { useFormState } from '../shared/useFormState'
import ui from '../shared/window.module.css'

export default function ProjectFields({ initial, onPatch }) {
  const { form, set, clear } = useFormState(initial)
  return (
    <FieldsPanel
      payload={{ due_date: form.due_date || null }}
      onPatch={onPatch}
      fields={[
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
              aria-label="Дедлайн проєкту"
              value={form.due_date}
              onChange={(e) => set('due_date')(e.target.value)}
            />
          ),
        },
      ]}
    />
  )
}
