import ExpandableCard, { AutoOpen } from '../shared/ExpandableCard'
import styles from './PlayersSection.module.css'
import { cleanName } from './playerMeta'
import PlayerAvatar from './PlayerAvatar'
import PlayerEditor from './PlayerEditor'

export default function NewPlayerCard({
  worldId,
  locations,
  accent,
  form,
  setForm,
  saving,
  onSave,
  onDiscard,
}) {
  const draftName = cleanName(form.nickname)

  return (
    <ExpandableCard
      showExpandBtn={false}
      onClose={onDiscard}
      expandedContent={({ close }) => (
        <PlayerEditor
          worldId={worldId}
          locations={locations}
          accent={accent}
          form={form}
          setForm={setForm}
          saving={saving}
          isNew
          currentAvatarUrl={null}
          onSave={() => onSave(close)}
          onCancel={close}
        />
      )}
    >
      <AutoOpen />
      <div className={styles.playerRow}>
        <PlayerAvatar src={null} name={draftName} dead={false} />
        <div className={styles.playerInfo}>
          <div className={`${styles.playerName} ${draftName ? '' : styles.draftName}`}>
            {draftName || 'Новий персонаж…'}
          </div>
        </div>
      </div>
    </ExpandableCard>
  )
}
