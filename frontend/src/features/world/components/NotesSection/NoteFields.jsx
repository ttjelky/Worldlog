import FieldsPanel from '../shared/FieldsPanel'
import { useFormState } from '../shared/useFormState'
import styles from './NotesSection.module.css'
import { NOTE_COLORS, parseTags } from './noteMeta'
import TagsEditor from './TagsEditor'

// Теги й колір відкритої нотатки: назву й текст правлять прямо в ній
export default function NoteFields({ initial, onPatch }) {
  const { form, set } = useFormState(initial)
  const tags = parseTags(form.tags)
  const setTags = (next) => set('tags')(next.join(', '))

  return (
    <FieldsPanel
      payload={{ tags: form.tags, color: form.color }}
      onPatch={onPatch}
      fields={[
        {
          id: 'tags',
          label: 'Теги',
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
                  onClick={() => set('color')(c.value)}
                />
              ))}
            </div>
          ),
        },
      ]}
    />
  )
}
