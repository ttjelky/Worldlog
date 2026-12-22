import ExpandableCard, { AutoOpen } from '../shared/ExpandableCard'
import styles from './NotesSection.module.css'
import { cleanTitle } from './noteMeta'
import NoteEditor from './NoteEditor'

export default function NewNoteCard({ worldId, accent, form, setForm, saving, onSave, onDiscard }) {
  const draftTitle = cleanTitle(form.title)

  return (
    <ExpandableCard
      showExpandBtn={false}
      onClose={onDiscard}
      expandedContent={({ close }) => (
        <NoteEditor
          worldId={worldId}
          accent={accent}
          form={form}
          setForm={setForm}
          saving={saving}
          isNew
          onSave={() => onSave(close)}
          onCancel={close}
        />
      )}
    >
      <AutoOpen />
      <div className={styles.noteItem}>
        <div className={styles.noteContent}>
          <div className={`${styles.noteTitle} ${draftTitle ? '' : styles.draftTitle}`}>
            {draftTitle || 'Нова нотатка…'}
          </div>
        </div>
      </div>
    </ExpandableCard>
  )
}
