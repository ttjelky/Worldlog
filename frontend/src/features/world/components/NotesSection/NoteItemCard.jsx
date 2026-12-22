import ExpandableCard from '../shared/ExpandableCard'
import NoteDetails from './NoteDetails'
import NoteEditor from './NoteEditor'
import NoteRow from './NoteRow'

export default function NoteItemCard({
  note,
  worldId,
  locations,
  accent,
  canEdit,
  isEditing,
  form,
  setForm,
  saving,
  onEdit,
  onSave,
  onCancelEdit,
  onDelete,
  onTogglePin,
  onPromoteToWiki,
  promoting,
  onDiscardEdit,
}) {
  return (
    <ExpandableCard
      clickOpens
      showExpandBtn={false}
      onClose={onDiscardEdit}
      expandedContent={({ close }) =>
        isEditing ? (
          <NoteEditor
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={saving}
            isNew={false}
            onSave={onSave}
            onCancel={onCancelEdit}
          />
        ) : (
          <NoteDetails
            note={note}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={() => onEdit(note)}
            onDelete={() => {
              onDelete(note)
              close()
            }}
            onTogglePin={() => onTogglePin(note)}
            onPromoteToWiki={() => onPromoteToWiki(note)}
            promoting={promoting}
          />
        )
      }
    >
      <NoteRow
        note={note}
        worldId={worldId}
        locations={locations}
        accent={accent}
        canEdit={canEdit}
        onEdit={onEdit}
        onDelete={onDelete}
        onTogglePin={onTogglePin}
      />
    </ExpandableCard>
  )
}
