import ExpandableCard from '../shared/ExpandableCard'
import PlayerDetails from './PlayerDetails'
import PlayerEditor from './PlayerEditor'
import PlayerRow from './PlayerRow'

export default function PlayerItemCard({
  player,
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
  onDiscardEdit,
}) {
  return (
    <ExpandableCard
      clickOpens
      showExpandBtn={false}
      onClose={onDiscardEdit}
      expandedContent={({ close }) =>
        isEditing ? (
          <PlayerEditor
            worldId={worldId}
            locations={locations}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={saving}
            isNew={false}
            currentAvatarUrl={player.avatar}
            onSave={onSave}
            onCancel={onCancelEdit}
          />
        ) : (
          <PlayerDetails
            player={player}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={() => onEdit(player)}
            onDelete={() => {
              onDelete(player)
              close()
            }}
          />
        )
      }
    >
      <PlayerRow
        player={player}
        worldId={worldId}
        accent={accent}
        canEdit={canEdit}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </ExpandableCard>
  )
}
