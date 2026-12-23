import EditorForm, { RichField, TitleInput } from '../shared/EditorForm'
import { useFormState } from '../shared/useFormState'
import styles from './NotesSection.module.css'
import { NOTE_COLORS, parseTags, cleanTitle } from './noteMeta'
import TagsEditor from './TagsEditor'

export default function NoteEditor({ worldId, accent, initial, saving, isNew, onSave, onCancel }) {
  const { form, setForm, clear } = useFormState(initial)
  const tags = parseTags(form.tags)
  const setTags = (next) => setForm((f) => ({ ...f, tags: next.join(', ') }))

  return (
    <EditorForm
      accent={accent}
      heading={isNew ? 'Нова нотатка' : 'Редагування нотатки'}
      isNew={isNew}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      canSave={Boolean(cleanTitle(form.title))}
      saving={saving}
      onSave={() => onSave({ ...form, title: cleanTitle(form.title) })}
      onCancel={onCancel}
      title={
        <TitleInput
          label="Назва нотатки"
          placeholder="Назва нотатки"
          value={form.title}
          onChange={(title) => setForm((f) => ({ ...f, title }))}
        />
      }
      fields={[
        {
          id: 'content',
          label: 'Текст',
          // Нотатка без тексту — рідкість, тож поле відкрите одразу
          open: true,
          filled: Boolean(form.content),
          clear: clear({ content: '' }),
          render: () => (
            <RichField
              worldId={worldId}
              label="Зміст нотатки"
              value={form.content}
              onChange={(content) => setForm((f) => ({ ...f, content }))}
              minRows={8}
              placeholder="Почни писати…"
            />
          ),
        },
        {
          id: 'tags',
          label: 'Теги',
          filled: tags.length > 0,
          clear: clear({ tags: '' }),
          render: () => (
            <TagsEditor
              tags={tags}
              onAdd={(parts) => setTags([...new Set([...tags, ...parts])])}
              onRemove={(tag) => setTags(tags.filter((t) => t !== tag))}
            />
          ),
        },
        {
          id: 'color',
          label: 'Колір',
          filled: Boolean(form.color),
          clear: clear({ color: '' }),
          render: () => (
            <div className={styles.colorRow} role="group" aria-label="Колір нотатки">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.value || 'none'}
                  type="button"
                  className={styles.colorSwatch}
                  style={c.value ? { background: c.value } : undefined}
                  title={c.label}
                  aria-label={c.label}
                  aria-pressed={(form.color || '') === c.value}
                  onClick={() => setForm((f) => ({ ...f, color: c.value }))}
                />
              ))}
            </div>
          ),
        },
      ]}
    />
  )
}
