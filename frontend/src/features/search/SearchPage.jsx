import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import api from '../../api'
import { useAuth } from '../../auth'
import { queryKeys } from '../../shared/api/queryKeys'
import { plural } from '../../shared/utils/plural'
import { getFriendshipAction } from '../../shared/utils/friendship'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import { useFeedback } from '../../shared/feedback/FeedbackProvider'
import UserAvatar from '../../shared/components/UserAvatar/UserAvatar'
import { getWorldCoverUrl } from '../../shared/stockImages'
import SearchSkeleton from './components/SearchSkeleton'
import styles from './SearchPage.module.css'

export default function SearchPage() {
  useDocumentTitle('Пошук')
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user: currentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [scope, setScope] = useState('all') // 'all' | 'worlds' | 'users'
  const { notify } = useFeedback()
  // Локальні виклики фідбеку йдуть у спільний тост
  const setSnackbar = ({ message }) => notify(message)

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

  const refreshFriends = () => {
    qc.invalidateQueries({ queryKey: queryKeys.friends() })
    qc.invalidateQueries({ queryKey: queryKeys.userSearch() })
  }

  const requestAccess = useMutation({
    mutationFn: (worldId) => api.post(`/worlds/${worldId}/access-requests/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.myAccessRequests() })
      setSnackbar({ open: true, message: 'Запит на доступ надіслано' })
    },
    onError: (err) => {
      qc.invalidateQueries({ queryKey: queryKeys.myAccessRequests() })
      setSnackbar({
        open: true,
        message: err.response?.data?.detail || 'Не вдалося надіслати запит',
      })
    },
  })

  const sendRequest = useMutation({
    mutationFn: (userId) => api.post('/friends/send/', { user_id: userId }),
    onSuccess: () => {
      refreshFriends()
      setSnackbar({ open: true, message: 'Запит надіслано' })
    },
    onError: (err) => {
      setSnackbar({ open: true, message: err.response?.data?.detail || 'Не вдалося надіслати запит' })
    },
  })

  const cancelRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/cancel/`),
    onSuccess: () => {
      refreshFriends()
      setSnackbar({ open: true, message: 'Запит скасовано' })
    },
    onError: (err) => {
      setSnackbar({ open: true, message: err.response?.data?.detail || 'Не вдалося скасувати запит' })
    },
  })

  const acceptRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/accept/`),
    onSuccess: () => {
      refreshFriends()
      setSnackbar({ open: true, message: 'Запит прийнято' })
    },
    onError: (err) => {
      setSnackbar({ open: true, message: err.response?.data?.detail || 'Не вдалося прийняти запит' })
    },
  })

  const rejectRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/reject/`),
    onSuccess: () => {
      refreshFriends()
      setSnackbar({ open: true, message: 'Запит відхилено' })
    },
    onError: (err) => {
      setSnackbar({ open: true, message: err.response?.data?.detail || 'Не вдалося відхилити запит' })
    },
  })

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
  const friendBusy =
    sendRequest.isPending || cancelRequest.isPending || acceptRequest.isPending || rejectRequest.isPending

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
                {plural(worldResults.length + userResults.length, ['результат', 'результати', 'результатів'])}
                {' '}за запитом «{query}»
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
                      Публічні світи <span className={styles.hubCount}>{publicWorlds.length}</span>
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
                  <section className={styles.hubSection} aria-label="Запити в друзі">
                <h2 className={styles.hubTitle}>
                  Запити <span className={styles.hubCount}>{hubRequests.length}</span>
                </h2>
                <div className={styles.userList}>
                  {hubRequests.map((f) =>
                    f.other_user ? (
                      <div key={f.id} className={styles.userRow}>
                        <button
                          type="button"
                          className={styles.userMain}
                          onClick={() => navigate(`/app/profile/${f.other_user.username}`)}
                        >
                          <UserAvatar user={f.other_user} size="sm" />
                          <span className={styles.userName}>
                            {f.other_user.display_name || f.other_user.username}
                          </span>
                        </button>
                        <div className={styles.userActions}>
                          <button
                            type="button"
                            className={styles.miniAccept}
                            onClick={() => acceptRequest.mutate(f.id)}
                            disabled={friendBusy}
                            aria-label="Прийняти запит"
                          >
                            <CheckIcon fontSize="small" />
                          </button>
                          <button
                            type="button"
                            className={styles.miniReject}
                            onClick={() => rejectRequest.mutate(f.id)}
                            disabled={friendBusy}
                            aria-label="Відхилити запит"
                          >
                            <CloseIcon fontSize="small" />
                          </button>
                        </div>
                      </div>
                    ) : null,
                    )}
                  </div>
                </section>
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

function UserRow({ user, action, busy, onAdd, onCancel, onAccept, onNavigate }) {
  return (
    <div className={styles.userRow}>
      <button
        type="button"
        className={styles.userMain}
        onClick={() => onNavigate(`/app/profile/${user.username}`)}
      >
        <UserAvatar user={user} size="sm" />
        <span className={styles.userName}>{user.display_name || user.username}</span>
      </button>
      {action.kind === 'add' && (
        <button type="button" className={styles.addBtn} onClick={onAdd} disabled={busy}>
          Додати
        </button>
      )}
      {action.kind === 'cancel' && (
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={() => onCancel(action.id)}
          disabled={busy}
        >
          Скасувати
        </button>
      )}
      {action.kind === 'friends' && <span className={styles.stateBadge}>У друзях</span>}
      {action.kind === 'accept' && (
        <button type="button" className={styles.addBtn} onClick={() => onAccept(action.id)} disabled={busy}>
          Прийняти
        </button>
      )}
      {action.kind === 'open' && null}
    </div>
  )
}

function WorldSearchResult({ world, index = 0, showAccess = true, accessSent, onRequestAccess, loading, onNavigate }) {
  const percent = world.todos_count ? Math.round((world.todos_done / world.todos_count) * 100) : 0
  const variant = index % 2 === 0 ? styles.cardSky : styles.cardSlate
  const coverSrc = getWorldCoverUrl(world)

  return (
    <article
      className={`${styles.worldCard} ${variant}`}
    >
      {coverSrc && (
        <div className={styles.cardCoverWrap} aria-hidden="true">
          <img src={coverSrc} alt="" className={styles.cardCover} loading="lazy" decoding="async" />
        </div>
      )}
      <div className={styles.cardTop}>
        <span className={styles.cardNumber}>{String(index + 1).padStart(2, '0')}</span>
        <span className={styles.cardThemeBadge}>
          {world.is_public ? 'Публічний' : 'Приватний'}
        </span>
      </div>
      <button
        type="button"
        className={styles.cardTitleBtn}
        onClick={() => onNavigate(`/app/worlds/${world.id}`)}
        aria-label={`Відкрити світ «${world.name}»`}
      >
        <h3 className={styles.cardTitle}>{world.name}</h3>
      </button>
      <div className={styles.cardFooter}>
        <div className={styles.cardOwner}>
          <UserAvatar
            username={world.owner_username}
            avatarUrl={world.owner_avatar_url}
            size="xs"
            className={styles.ownerAvatarWrap}
          />
          <span className={styles.ownerName}>@{world.owner_username}</span>
        </div>
        <div className={styles.cardProgressTrack}>
          <div className={styles.cardProgressFill} style={{ width: `${percent}%` }} />
        </div>
        {showAccess && (
          accessSent ? (
            <span className={styles.sentBadge}>Запит надіслано</span>
          ) : (
            <button
              type="button"
              className={styles.accessPill}
              onClick={() => onRequestAccess(world.id)}
              disabled={loading}
            >
              Запросити доступ
            </button>
          )
        )}
      </div>
    </article>
  )
}
