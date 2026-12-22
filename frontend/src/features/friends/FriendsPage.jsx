import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import PeopleIcon from '@mui/icons-material/People'
import MailIcon from '@mui/icons-material/Mail'
import SearchIcon from '@mui/icons-material/Search'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue'
import { getFriendshipAction } from '../../shared/utils/friendship'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import UserAvatar from '../../shared/components/UserAvatar/UserAvatar'
import FriendsList from './components/FriendsList'
import FriendRequestsList from './components/FriendRequestsList'
import FriendsSkeleton from './components/FriendsSkeleton'
import styles from './FriendsPage.module.css'

export default function FriendsPage() {
  useDocumentTitle('Друзі')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const qc = useQueryClient()
  const { user: currentUser } = useAuth()
  const [tab, setTab] = useState(searchParams.get('tab') === 'requests' ? 1 : 0)
  const [confirmRemove, setConfirmRemove] = useState(null)
  const { notify } = useFeedback()
  const [userSearch, setUserSearch] = useState('')
  const debouncedSearch = useDebouncedValue(userSearch.trim(), 300)

  const { data: searchUsers = [] } = useQuery({
    queryKey: queryKeys.userSearch(debouncedSearch),
    queryFn: () =>
      api.get('/users/search/', { params: { q: debouncedSearch } }).then((r) => r.data),
    enabled: debouncedSearch.length >= 2,
    staleTime: 5000,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: queryKeys.friends() })
    qc.invalidateQueries({ queryKey: queryKeys.userSearch() })
  }

  const sendRequest = useMutation({
    mutationFn: (userId) => api.post('/friends/send/', { user_id: userId }),
    onSuccess: () => {
      refresh()
      notify('Запит надіслано')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося надіслати запит')
    },
  })

  const cancelRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/cancel/`),
    onSuccess: () => {
      refresh()
      notify('Запит скасовано')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося скасувати запит')
    },
  })

  useEffect(() => {
    if (searchParams.get('tab') === 'requests') {
      setTab(1)
      // Зберігаємо решту query-параметрів, чистимо лише tab.
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('tab')
          return next
        },
        { replace: true },
      )
    }
  }, [searchParams, setSearchParams])

  const { data: friendships = [], isLoading } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
  })

  const acceptRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/accept/`),
    onSuccess: () => {
      refresh()
      notify('Запит прийнято')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося прийняти запит')
    },
  })

  const rejectRequest = useMutation({
    mutationFn: (id) => api.post(`/friends/${id}/reject/`),
    onSuccess: () => {
      refresh()
      notify('Запит відхилено')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося відхилити запит')
    },
  })

  const removeFriend = useMutation({
    mutationFn: (id) => api.delete(`/friends/${id}/`),
    onSuccess: () => {
      refresh()
      notify('Користувача видалено з друзів')
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося видалити з друзів')
    },
  })

  const friends = friendships.filter((f) => f.status === 'accepted')
  // Напрямок заявки визначає поле sender (з fallback на user_a для старих даних).
  const isSentByMe = (f) => (f.sender ?? f.user_a) === currentUser?.id
  const receivedRequests = friendships.filter(
    (f) => f.status === 'pending' && currentUser && !isSentByMe(f),
  )
  const sentRequests = friendships.filter(
    (f) => f.status === 'pending' && currentUser && isSentByMe(f),
  )

  // Стан кнопки в результатах пошуку за наявною дружбою
  const searchAction = (u) => getFriendshipAction(u.friendship, currentUser?.id)

  const searchBusy = sendRequest.isPending || cancelRequest.isPending

  return (
    <div className={styles.appShell}>
      <Navbar
        activePage="friends"
        logoSrc="/worldlog-logo.png"
        onNavigate={(id) => goSection(id, navigate)}
      />

      <main id="main-content" className={styles.page}>
        <section className={styles.pageHero}>
          <div className={styles.pageHeroText}>
            <p className={styles.pageEyebrow}>Команда та спільнота</p>
            <h1 className={styles.pageTitle}>Друзі</h1>
          </div>

          <div className={styles.tabsWrap}>
            <div className={styles.tabs} role="tablist" aria-label="Розділи друзів">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 0}
                className={`${styles.tab} ${tab === 0 ? styles.tabActive : ''}`}
                onClick={() => setTab(0)}
              >
                <PeopleIcon className={styles.tabIcon} />
                Друзі ({friends.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 1}
                className={`${styles.tab} ${tab === 1 ? styles.tabActive : ''}`}
                onClick={() => setTab(1)}
              >
                <MailIcon className={styles.tabIcon} />
                Запити
                {receivedRequests.length > 0 ? (
                  <span className={styles.unreadBadge}>{receivedRequests.length}</span>
                ) : (
                  ' (0)'
                )}
              </button>
            </div>
          </div>
        </section>

        {isLoading ? (
          <>
            <LinearProgress className={styles.loader} />
            <FriendsSkeleton />
          </>
        ) : tab === 0 ? (
          <>
            <div className={styles.searchWrap}>
              <label className={styles.searchPill}>
                <SearchIcon className={styles.searchIcon} />
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="Знайти гравця за нікнеймом…"
                  aria-label="Знайти користувача"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                {userSearch && (
                  <button
                    type="button"
                    className={styles.searchClearBtn}
                    aria-label="Очистити пошук"
                    onClick={() => setUserSearch('')}
                  >
                    <CloseIcon fontSize="small" />
                  </button>
                )}
              </label>
              {userSearch.trim().length === 1 && (
                <p className={styles.searchHint}>Введи мінімум 2 символи</p>
              )}
              {debouncedSearch.length >= 2 && (
                <div className={styles.searchResults}>
                  {userSearch.trim() !== debouncedSearch ? (
                    <p className={styles.searchHint}>Пошук…</p>
                  ) : searchUsers.length === 0 ? (
                    <p className={styles.searchHint}>Нічого не знайдено</p>
                  ) : (
                    searchUsers.map((u) => {
                      const action = searchAction(u)
                      return (
                        <div key={u.id} className={styles.searchResult}>
                          <button
                            type="button"
                            className={styles.searchUserLink}
                            onClick={() => navigate(`/app/profile/${u.username}`)}
                          >
                            <UserAvatar username={u.username} avatarUrl={u.avatar_url} size="sm" />
                            <span className={styles.searchResultName}>@{u.username}</span>
                          </button>
                          {action.kind === 'add' && (
                            <button
                              type="button"
                              className={styles.addBtn}
                              onClick={() => sendRequest.mutate(u.id)}
                              disabled={searchBusy}
                            >
                              Додати
                            </button>
                          )}
                          {action.kind === 'cancel' && (
                            <button
                              type="button"
                              className={styles.cancelBtn}
                              onClick={() => cancelRequest.mutate(action.id)}
                              disabled={searchBusy}
                            >
                              Скасувати
                            </button>
                          )}
                          {action.kind === 'friends' && (
                            <span className={styles.stateBadge}>У друзях</span>
                          )}
                          {action.kind === 'accept' && (
                            <button
                              type="button"
                              className={styles.addBtn}
                              onClick={() => acceptRequest.mutate(action.id)}
                              disabled={searchBusy || acceptRequest.isPending}
                            >
                              Прийняти
                            </button>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              )}
            </div>
            <FriendsList
              friends={friends}
              onRemove={(friendship) => setConfirmRemove(friendship)}
              loading={removeFriend.isPending}
            />
          </>
        ) : (
          <FriendRequestsList
            received={receivedRequests}
            sent={sentRequests}
            onAccept={acceptRequest.mutate}
            onReject={rejectRequest.mutate}
            onCancel={cancelRequest.mutate}
            loading={acceptRequest.isPending || rejectRequest.isPending || cancelRequest.isPending}
          />
        )}
      </main>

      <Dialog
        open={Boolean(confirmRemove)}
        onClose={() => !removeFriend.isPending && setConfirmRemove(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: { className: styles.confirmPaper },
        }}
      >
        <DialogTitle className={styles.confirmTitle}>Видалити з друзів?</DialogTitle>
        <DialogContent>
          Ви впевнені, що хочете видалити <strong>@{confirmRemove?.other_user?.username}</strong> зі
          списку друзів?
        </DialogContent>
        <DialogActions className={styles.confirmActions}>
          <Button
            className={styles.confirmCancelBtn}
            onClick={() => setConfirmRemove(null)}
            disabled={removeFriend.isPending}
          >
            Скасувати
          </Button>
          <Button
            className={styles.confirmDangerBtn}
            disabled={removeFriend.isPending}
            onClick={() => {
              if (!confirmRemove) return
              removeFriend.mutate(confirmRemove.id, {
                onSettled: () => setConfirmRemove(null),
              })
            }}
          >
            {removeFriend.isPending ? 'Видалення…' : 'Видалити'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
