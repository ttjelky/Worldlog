import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Menu,
  MenuItem,
} from '@mui/material'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import Group from '@mui/icons-material/GroupOutlined'
import History from '@mui/icons-material/HistoryOutlined'
import Search from '@mui/icons-material/Search'
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFriendActions } from '../../shared/hooks/useFriendActions'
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
  paletteVars,
} from '../../shared/ui'
import { getFriendshipAction } from '../../shared/utils/friendship'
import FriendRequests from './components/FriendRequests'
import InviteToWorldDialog from './components/InviteToWorldDialog'
import styles from './FriendsPage.module.css'

export default function FriendsPage() {
  useDocumentTitle('Друзі')
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const [search, setSearch] = useState('')
  const [menu, setMenu] = useState(null) // { anchor, friendship }
  const [invitee, setInvitee] = useState(null)
  const [toRemove, setToRemove] = useState(null)
  const actions = useFriendActions()

  const query = search.trim()
  const debounced = useDebouncedValue(query, 300)
  const searching = query.length >= 2

  const { data: found = [], isFetching: finding } = useQuery({
    queryKey: queryKeys.userSearch(debounced),
    queryFn: () => api.get('/users/search/', { params: { q: debounced } }).then((r) => r.data),
    enabled: debounced.length >= 2,
    staleTime: 5000,
  })

  const {
    data: friendships = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
  })

  // Напрямок заявки визначає поле sender (user_a для старих даних).
  const isMine = (f) => (f.sender ?? f.user_a) === currentUser?.id
  const known = friendships.filter((f) => f.other_user)
  const friends = known.filter((f) => f.status === 'accepted')
  const received = known.filter((f) => f.status === 'pending' && !isMine(f))
  const sent = known.filter((f) => f.status === 'pending' && isMine(f))

  return (
    <AppPage
      vars={paletteVars('moss')}
      hero={
        <PageHero
          compact
          label="Пошук гравців"
          cover="/world-covers/mangrove-swamp.jpg"
          color="#3F5C27"
          aside={
            <FriendRequests
              requests={received}
              busy={actions.busy}
              onAccept={actions.accept.mutate}
              onReject={actions.reject.mutate}
            />
          }
        >
          <div className={styles.search}>
            <SearchField
              large
              value={search}
              onChange={setSearch}
              placeholder="Знайти гравця"
              label="Знайти гравця"
            />
          </div>
        </PageHero>
      }
    >
      {searching && (
        <Section icon={Search} title="Знайдені гравці">
          {query !== debounced || (finding && found.length === 0) ? (
            <p className={styles.hint}>Шукаємо…</p>
          ) : found.length === 0 ? (
            <EmptyNote>Гравця «{query}» не знайдено.</EmptyNote>
          ) : (
            <PersonGrid>
              {found.map((u) => {
                const action = getFriendshipAction(u.friendship, currentUser?.id)
                return (
                  <PersonCard
                    key={u.id}
                    user={u}
                    note={action.kind === 'friends' ? 'Ви друзі' : undefined}
                  >
                    <FriendshipActions
                      action={action}
                      busy={actions.busy}
                      onAdd={() => actions.send.mutate(u.id)}
                      onCancel={actions.cancel.mutate}
                      onAccept={actions.accept.mutate}
                    />
                  </PersonCard>
                )
              })}
            </PersonGrid>
          )}
        </Section>
      )}

      {!searching && (
        <Section icon={Group} title="Мої друзі">
          {isLoading ? (
            <p className={styles.hint}>Завантаження…</p>
          ) : isError ? (
            <EmptyNote
              action={
                <button type="button" className={controls.primary} onClick={() => refetch()}>
                  Спробувати ще
                </button>
              }
            >
              Не вдалося завантажити друзів.
            </EmptyNote>
          ) : friends.length === 0 ? (
            <EmptyNote>Поки нікого немає. Знайди гравця за нікнеймом угорі.</EmptyNote>
          ) : (
            <PersonGrid>
              {friends.map((f) => (
                <PersonCard
                  key={f.id}
                  user={f.other_user}
                  corner={
                    <button
                      type="button"
                      className={controls.icon}
                      aria-label={`Дії з гравцем ${f.other_user.username}`}
                      aria-haspopup="menu"
                      onClick={(e) => setMenu({ anchor: e.currentTarget, friendship: f })}
                    >
                      <MoreHorizIcon />
                    </button>
                  }
                />
              ))}
            </PersonGrid>
          )}
        </Section>
      )}

      {!searching && sent.length > 0 && (
        <Section icon={History} title="Чекають на відповідь">
          <PersonGrid>
            {sent.map((f) => (
              <PersonCard key={f.id} user={f.other_user}>
                <button
                  type="button"
                  className={controls.quiet}
                  disabled={actions.busy}
                  onClick={() => actions.cancel.mutate(f.id)}
                >
                  Скасувати запит
                </button>
              </PersonCard>
            ))}
          </PersonGrid>
        </Section>
      )}

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => navigate(`/app/profile/${menu.friendship.other_user.username}`)}>
          Відкрити профіль
        </MenuItem>
        <MenuItem
          onClick={() => {
            setInvitee(menu.friendship.other_user)
            setMenu(null)
          }}
        >
          Запросити у світ
        </MenuItem>
        <MenuItem
          onClick={() => {
            setToRemove(menu.friendship)
            setMenu(null)
          }}
        >
          Видалити з друзів
        </MenuItem>
      </Menu>

      {invitee && <InviteToWorldDialog friend={invitee} onClose={() => setInvitee(null)} />}

      <Dialog
        open={Boolean(toRemove)}
        onClose={() => !actions.remove.isPending && setToRemove(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Видалити з друзів?</DialogTitle>
        <DialogContent>
          {toRemove?.other_user?.display_name || toRemove?.other_user?.username} зникне з твого
          списку друзів. Доступ до спільних світів залишиться.
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setToRemove(null)} disabled={actions.remove.isPending}>
            Скасувати
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={actions.remove.isPending}
            onClick={() =>
              actions.remove.mutate(toRemove.id, { onSettled: () => setToRemove(null) })
            }
          >
            Видалити
          </Button>
        </DialogActions>
      </Dialog>
    </AppPage>
  )
}
