import EditorForm, { RichField, TitleInput } from '../shared/EditorForm'
import { useFormState } from '../shared/useFormState'
import ui from '../shared/window.module.css'
import { cleanProjectTitle } from './projectMeta'

export default function ProjectEditor({
  worldId,
  accent,
  initial,
  saving,
  isNew,
  onSave,
  onCancel,
}) {
  const { form, setForm, clear } = useFormState(initial)
  const title = cleanProjectTitle(form.title)

  return (
    <EditorForm
      accent={accent}
      heading={isNew ? 'Новий проєкт' : 'Редагування проєкту'}
      isNew={isNew}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      canSave={Boolean(title)}
      saving={saving}
      onSave={() => onSave({ ...form, title, due_date: form.due_date || null })}
      onCancel={onCancel}
      title={
        <TitleInput
          label="Назва проєкту"
          placeholder="Назва проєкту"
          value={form.title}
          onChange={(value) => setForm((f) => ({ ...f, title: value }))}
        />
      }
      fields={[
        {
          id: 'description',
          label: 'Опис',
          filled: Boolean(form.description),
          clear: clear({ description: '' }),
          render: () => (
            <RichField
              worldId={worldId}
              label="Опис проєкту"
              value={form.description}
              onChange={(description) => setForm((f) => ({ ...f, description }))}
              placeholder="Що будуємо й навіщо…"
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
              aria-label="Дедлайн проєкту"
              value={form.due_date}
              onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
            />
          ),
        },
      ]}
    />
  )
}
