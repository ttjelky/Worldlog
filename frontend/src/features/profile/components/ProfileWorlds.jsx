import { Globe } from '../../../shared/components/PixelIcon/icons'
import WorldCard, { WorldGrid } from '../../../shared/components/WorldCard/WorldCard'
import AccessAction from '../../../shared/components/WorldCard/AccessAction'
import { useWorldAccess } from '../../../shared/hooks/useWorldAccess'
import { EmptyNote, Section } from '../../../shared/ui'

/**
 * Світи на чужому профілі: публічні та спільні приватні. Без доступу до світу
 * картка пропонує надіслати запит.
 */
export default function ProfileWorlds({ worlds, isLoading, username }) {
  const access = useWorldAccess()

  return (
    <Section id="profile-worlds" icon={Globe} title="Світи">
      {worlds.length > 0 ? (
        <WorldGrid>
          {worlds.map((w) => (
            <WorldCard
              key={w.id}
              world={w}
              action={!w.current_user_role && <AccessAction world={w} access={access} />}
            />
          ))}
        </WorldGrid>
      ) : isLoading ? (
        <EmptyNote>Завантаження…</EmptyNote>
      ) : (
        <EmptyNote>{username} поки не має публічних світів.</EmptyNote>
      )}
    </Section>
  )
}
