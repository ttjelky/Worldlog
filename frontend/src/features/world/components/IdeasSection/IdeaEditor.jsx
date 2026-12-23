import EditorForm, { RichField, TitleInput } from '../shared/EditorForm'
import { useFormState } from '../shared/useFormState'
import { cleanIdeaTitle } from './ideaMeta'

export default function IdeaEditor({ worldId, accent, initial, saving, isNew, onSave, onCancel }) {
  const { form, setForm, clear } = useFormState(initial)
  const title = cleanIdeaTitle(form.title)

  return (
    <EditorForm
      accent={accent}
      heading={isNew ? 'Нова ідея' : 'Редагування ідеї'}
      isNew={isNew}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      canSave={Boolean(title)}
      saving={saving}
      onSave={() => onSave({ ...form, title })}
      onCancel={onCancel}
      title={
        <TitleInput
          label="Назва ідеї"
          placeholder="Назва ідеї"
          value={form.title}
          onChange={(value) => setForm((f) => ({ ...f, title: value }))}
        />
      }
      fields={[
        {
          id: 'content',
          label: 'Опис',
          filled: Boolean(form.content),
          clear: clear({ content: '' }),
          render: () => (
            <RichField
              worldId={worldId}
              label="Опис ідеї"
              value={form.content}
              onChange={(content) => setForm((f) => ({ ...f, content }))}
              placeholder="Розкажи докладніше…"
            />
          ),
        },
      ]}
    />
  )
}
