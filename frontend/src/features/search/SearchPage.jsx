import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import Globe from '@mui/icons-material/PublicOutlined'
import Group from '@mui/icons-material/GroupOutlined'
import AccessAction from '../../shared/components/WorldCard/AccessAction'
import WorldCard, { WorldGrid } from '../../shared/components/WorldCard/WorldCard'
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFriendActions } from '../../shared/hooks/useFriendActions'
import { useWorldAccess } from '../../shared/hooks/useWorldAccess'
import {
  AppPage,
  EmptyNote,
  FriendshipActions,
  PageHero,
  PersonGrid,
  PersonCard,
  SearchField,
  Section,
  controls,
  paletteAccent,
  paletteVars,
} from '../../shared/ui'
import { getFriendshipAction } from '../../shared/utils/friendship'
import styles from './SearchPage.module.css'

export default function SearchPage() {
  useDocumentTitle('Пошук')
  const { user: currentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const friendActions = useFriendActions()
  const access = useWorldAccess()

  const rawQuery = searchParams.get('q') || ''
  const updateQuery = (next) => setSearchParams(next ? { q: next } : {}, { replace: true })
  const query = useDebouncedValue(rawQuery.trim(), 300)
  const searching = query.length >= 2

  // Без запиту бекенд віддає останні чужі публічні світи
  const worldsQuery = useQuery({
    queryKey: searching ? queryKeys.worldSearch(query) : queryKeys.publicWorlds(),
    queryFn: () =>
      api
        .get('/worlds/search/', { params: searching ? { q: query } : undefined })
        .then((r) => r.data),
    staleTime: 30000,
    placeholderData: keepPreviousData,
  })
  const usersQuery = useQuery({
    queryKey: queryKeys.userSearch(query),
    queryFn: () => api.get('/users/search/', { params: { q: query } }).then((r) => r.data),
    enabled: searching,
    staleTime: 5000,
    placeholderData: keepPreviousData,
  })

  const worlds = worldsQuery.data || []
  const users = (searching && usersQuery.data) || []
  const isLoading = worldsQuery.isLoading || (searching && usersQuery.isLoading)
  const isError = worldsQuery.isError || usersQuery.isError
  const isEmpty = !isLoading && !isError && worlds.length === 0 && users.length === 0

  return (
    <AppPage
      vars={paletteVars('map')}
      hero={
        <PageHero
          compact
          label="Пошук"
          cover="/world-covers/sky-temple.jpg"
          color={paletteAccent('map')}
        >
          <div className={styles.search}>
            <SearchField
              large
              autoFocus
              value={rawQuery}
              onChange={updateQuery}
              placeholder="Публічний світ або гравець"
              label="Пошук світів і гравців"
            />
          </div>
        </PageHero>
      }
    >
      {isLoading && <p className={styles.hint}>Шукаємо…</p>}
      {isError && (
        <EmptyNote
          action={
            <button
              type="button"
              className={controls.primary}
              onClick={() => {
                worldsQuery.refetch()
                if (searching) usersQuery.refetch()
              }}
            >
              Спробувати ще
            </button>
          }
        >
          Пошук зараз недоступний.
        </EmptyNote>
      )}
      {isEmpty && (
        <EmptyNote>
          {searching
            ? `За запитом «${query}» нічого не знайдено.`
            : 'Публічних світів інших гравців поки немає.'}
        </EmptyNote>
      )}

      {users.length > 0 && (
        <Section icon={Group} title="Гравці">
          <PersonGrid>
            {users.map((u) => {
              const action = getFriendshipAction(u.friendship, currentUser?.id)
              return (
                <PersonCard
                  key={u.id}
                  user={u}
                  note={action.kind === 'friends' ? 'Ви друзі' : undefined}
                >
                  <FriendshipActions
                    action={action}
                    busy={friendActions.busy}
                    onAdd={() => friendActions.send.mutate(u.id)}
                    onCancel={friendActions.cancel.mutate}
                    onAccept={friendActions.accept.mutate}
                  />
                </PersonCard>
              )
            })}
          </PersonGrid>
        </Section>
      )}

      {worlds.length > 0 && (
        <Section icon={Globe} title="Публічні світи">
          <WorldGrid>
            {worlds.map((w) => (
              <WorldCard
                key={w.id}
                world={w}
                showOwner
                action={!w.current_user_role && <AccessAction world={w} access={access} />}
              />
            ))}
          </WorldGrid>
        </Section>
      )}
    </AppPage>
  )
}
