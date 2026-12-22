import { useMemo, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import SearchIcon from '@mui/icons-material/Search'
import CloseIcon from '@mui/icons-material/Close'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import { plural } from '../../shared/utils/plural'
import { getFriendshipAction } from '../../shared/utils/friendship'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import SearchSkeleton from './components/SearchSkeleton'
import FriendRequestsHub from './components/FriendRequestsHub'
import { useSearchActions } from './useSearchActions'
import styles from './SearchPage.module.css'
import UserRow from './components/UserRow'
import WorldSearchResult from './components/WorldSearchResult'

export default function SearchPage() {
  useDocumentTitle('Пошук')
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [scope, setScope] = useState('all') // 'all' | 'worlds' | 'users'

  const rawQuery = searchParams.get('q') || ''
  const updateQuery = (next) => {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev)
        if (next) params.set('q', next)
        else params.delete('q')
        return params
      },
      { replace: true },
    )
  }

  // Актуальні вихідні PENDING-запити на доступ із сервера (без localStorage).
  const { data: myAccessRequests = [] } = useQuery({
    queryKey: queryKeys.myAccessRequests(),
    queryFn: () => api.get('/world-access-requests/mine/').then((r) => r.data),
    staleTime: 30000,
  })
  const sentAccessIds = useMemo(
    () => new Set(myAccessRequests.map((r) => r.world)),
    [myAccessRequests],
  )

  // Запит живе в навбарі (?q=), сторінка його лише читає
  const query = (searchParams.get('q') || '').trim()
  const showResults = query.length >= 2

  const { data: worldResults = [], isLoading: worldsLoading } = useQuery({
    queryKey: queryKeys.worldSearch(query),
    queryFn: () => api.get(`/worlds/search/?q=${encodeURIComponent(query)}`).then((r) => r.data),
    enabled: showResults,
    placeholderData: keepPreviousData,
  })

  const { data: userResults = [], isLoading: usersLoading } = useQuery({
    queryKey: queryKeys.userSearch(query),
    queryFn: () => api.get('/users/search/', { params: { q: query } }).then((r) => r.data),
    enabled: showResults,
    staleTime: 5000,
    placeholderData: keepPreviousData,
  })

  // Стрічка публічних світів для хаба (бекенд повертає останні без q)
  const { data: publicWorlds = [], isLoading: publicLoading } = useQuery({
    queryKey: queryKeys.publicWorlds(),
    queryFn: () => api.get('/worlds/search/').then((r) => r.data),
    enabled: !showResults,
    staleTime: 30000,
  })

  // Хаб: все доступне за категоріями, коли запиту ще немає
  const { data: myWorlds = [], isLoading: worldsHubLoading } = useQuery({
    queryKey: queryKeys.worlds(),
    queryFn: () => api.get('/worlds/').then((r) => r.data),
    enabled: !showResults,
  })
  const { data: friendships = [], isLoading: friendsHubLoading } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
    enabled: !showResults,
  })

  const { requestAccess, sendRequest, cancelRequest, acceptRequest, rejectRequest, friendBusy } =
    useSearchActions()

  const hubFriends = friendships.filter((f) => f.status === 'accepted')
  const hubRequests = friendships.filter(
    (f) => f.status === 'pending' && currentUser && (f.sender ?? f.user_a) !== currentUser.id,
  )

  const isLoadingResults = worldsLoading || usersLoading
  const hasResults = worldResults.length > 0 || userResults.length > 0
  const hubLoading = worldsHubLoading || friendsHubLoading || publicLoading
  const hubEmpty =
    myWorlds.length === 0 &&
    publicWorlds.length === 0 &&
    hubFriends.length === 0 &&
    hubRequests.length === 0

  const userAction = (u) => getFriendshipAction(u.friendship, currentUser?.id)

  return (
    <div className={styles.appShell}>
      <Navbar
        activePage="search"
        logoSrc="/worldlog-logo.png"
        onNavigate={(id) => goSection(id, navigate)}
      />

      <main id="main-content" className={styles.page}>
        <section className={styles.searchHero}>
          <div className={styles.hero}>
            <p className={styles.heroGreeting}>Досліджуй WorldLog</p>
            <h1 className={styles.heroTitle}>Пошук</h1>
          </div>

          <div className={styles.searchControls}>
            <label className={styles.searchBar}>
              <SearchIcon className={styles.searchBarIcon} />
              <input
                type="text"
                className={styles.searchBarInput}
                placeholder="Шукати світи, гравців або команди…"
                aria-label="Пошук світів і користувачів"
                value={rawQuery}
                onChange={(e) => updateQuery(e.target.value)}
                autoFocus={!rawQuery}
              />
              {rawQuery && (
                <button
                  type="button"
                  className={styles.searchBarClear}
                  aria-label="Очистити пошук"
                  onClick={() => updateQuery('')}
                >
                  <CloseIcon fontSize="small" />
                </button>
              )}
            </label>

            <div className={styles.scopePills} role="group" aria-label="Категорія пошуку">
              {[
                ['all', 'Усе'],
                ['worlds', showResults ? `Світи (${worldResults.length})` : 'Світи'],
                ['users', showResults ? `Користувачі (${userResults.length})` : 'Користувачі'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={scope === id}
                  className={`${styles.scopePill} ${scope === id ? styles.scopePillActive : ''}`}
                  onClick={() => setScope(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {showResults ? (
          <>
            <div className={styles.resultsInfo}>
              <span className={styles.resultCount}>
                {worldResults.length + userResults.length}{' '}
                {plural(worldResults.length + userResults.length, [
                  'результат',
                  'результати',
                  'результатів',
                ])}{' '}
                за запитом «{query}»
              </span>
            </div>

            {isLoadingResults && <SearchSkeleton />}

            {!isLoadingResults && !hasResults && (
              <div className={styles.emptyState}>
                <SearchIcon className={styles.emptyIcon} />
                <h3 className={styles.emptyTitle}>Нічого не знайдено</h3>
                <p className={styles.emptyText}>Спробуйте інший пошуковий запит</p>
              </div>
            )}

            {scope !== 'users' && worldResults.length > 0 && (
              <section className={styles.hubSection} aria-label="Знайдені світи">
                <h2 className={styles.hubTitle}>
                  Світи <span className={styles.hubCount}>{worldResults.length}</span>
                </h2>
                <div className={styles.resultsList}>
                  {worldResults.map((world, i) => (
                    <WorldSearchResult
                      key={world.id}
                      world={world}
                      index={i}
                      accessSent={sentAccessIds.has(world.id)}
                      onRequestAccess={(worldId) => requestAccess.mutate(worldId)}
                      loading={requestAccess.isPending}
                      onNavigate={navigate}
                    />
                  ))}
                </div>
              </section>
            )}

            {scope !== 'worlds' && userResults.length > 0 && (
              <section className={styles.hubSection} aria-label="Знайдені користувачі">
                <h2 className={styles.hubTitle}>
                  Користувачі <span className={styles.hubCount}>{userResults.length}</span>
                </h2>
                <div className={styles.userList}>
                  {userResults.map((u) => (
                    <UserRow
                      key={u.id}
                      user={u}
                      action={userAction(u)}
                      busy={friendBusy}
                      onAdd={() => sendRequest.mutate(u.id)}
                      onCancel={(id) => cancelRequest.mutate(id)}
                      onAccept={(id) => acceptRequest.mutate(id)}
                      onNavigate={navigate}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <>
            {hubLoading && <SearchSkeleton />}

            {!hubLoading && (
              <>
                {hubEmpty ? (
                  <div className={styles.emptyState}>
                    <SearchIcon className={styles.emptyIcon} />
                    <h3 className={styles.emptyTitle}>Поки порожньо</h3>
                    <p className={styles.emptyText}>Створіть світ або додайте друзів</p>
                  </div>
                ) : (
                  <>
                    {scope !== 'users' && myWorlds.length > 0 && (
                      <section className={styles.hubSection} aria-label="Мої світи">
                        <h2 className={styles.hubTitle}>
                          Світи <span className={styles.hubCount}>{myWorlds.length}</span>
                        </h2>
                        <div className={styles.resultsList}>
                          {myWorlds.map((world, i) => (
                            <WorldSearchResult
                              key={world.id}
                              world={world}
                              index={i}
                              showAccess={false}
                              onNavigate={navigate}
                            />
                          ))}
                        </div>
                      </section>
                    )}

                    {scope !== 'users' && publicWorlds.length > 0 && (
                      <section className={styles.hubSection} aria-label="Публічні світи">
                        <h2 className={styles.hubTitle}>
                          Публічні світи{' '}
                          <span className={styles.hubCount}>{publicWorlds.length}</span>
                        </h2>
                        <div className={styles.resultsList}>
                          {publicWorlds.map((world, i) => (
                            <WorldSearchResult
                              key={world.id}
                              world={world}
                              index={i}
                              accessSent={sentAccessIds.has(world.id)}
                              onRequestAccess={(worldId) => requestAccess.mutate(worldId)}
                              loading={requestAccess.isPending}
                              onNavigate={navigate}
                            />
                          ))}
                        </div>
                      </section>
                    )}

                    {scope !== 'worlds' && hubFriends.length > 0 && (
                      <section className={styles.hubSection} aria-label="Мої друзі">
                        <h2 className={styles.hubTitle}>
                          Друзі <span className={styles.hubCount}>{hubFriends.length}</span>
                        </h2>
                        <div className={styles.userList}>
                          {hubFriends.map((f) =>
                            f.other_user ? (
                              <UserRow
                                key={f.id}
                                user={f.other_user}
                                action={{ kind: 'open' }}
                                onNavigate={navigate}
                              />
                            ) : null,
                          )}
                        </div>
                      </section>
                    )}

                    {scope !== 'worlds' && hubRequests.length > 0 && (
                      <FriendRequestsHub
                        requests={hubRequests}
                        busy={friendBusy}
                        onAccept={(id) => acceptRequest.mutate(id)}
                        onReject={(id) => rejectRequest.mutate(id)}
                        onNavigate={navigate}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
