import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useDebouncedValue } from '../../../../shared/hooks/useDebouncedValue'
import UserAvatar from '../../../../shared/components/UserAvatar/UserAvatar'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { ChoiceChips } from '../shared/EditorForm'
import SearchInput from '../shared/SearchInput'
import ui from '../shared/window.module.css'
import { ROLE_OPTIONS } from './participantMeta'
import styles from './ParticipantsSection.module.css'

// Пошук людей і друзі, яких у світі ще немає. Роль редактора дає лише власник.
export default function AddParticipant({ worldId, isOwner, ownerId }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim(), 300)
  const [role, setRole] = useState('viewer')

  const { data: results = [], isFetching } = useQuery({
    queryKey: queryKeys.participantSearch(worldId, debounced),
    queryFn: () =>
      api
        .get(`/worlds/${worldId}/participants/search/`, { params: { q: debounced } })
        .then((r) => r.data),
    enabled: debounced.length >= 2,
    staleTime: 5000,
  })

  // Без пошуку одразу показуємо друзів, яких ще немає у світі
  const { data: friendships = [] } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
  })
  const { data: members = [] } = useQuery({
    queryKey: queryKeys.memberships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/memberships/`).then((r) => r.data),
  })
  const memberIds = new Set([ownerId, ...members.map((m) => m.user)])
  const friends = friendships
    .filter((f) => f.status === 'accepted' && f.other_user && !memberIds.has(f.other_user.id))
    .map((f) => ({ ...f.other_user, is_friend: true }))
  const searching = search.trim().length >= 2
  const people = searching ? results.filter((u) => !memberIds.has(u.id)) : friends

  const inviteMutation = useMutation({
    mutationFn: (person) => api.post(`/worlds/${worldId}/memberships/`, { user: person.id, role }),
    onSuccess: (_, person) => {
      qc.invalidateQueries({ queryKey: queryKeys.memberships(worldId) })
      setSearch('')
      notify(`${person.display_name || person.username} тепер у світі`)
    },
    onError: (e) =>
      notify(
        e.response?.data?.detail ||
          e.response?.data?.non_field_errors?.[0] ||
          'Не вдалося додати учасника',
      ),
  })

  return (
    <>
      <SearchInput
        autoFocus
        className={styles.search}
        placeholder="Знайти за нікнеймом"
        value={search}
        onChange={setSearch}
      />
      {isOwner && (
        <ChoiceChips
          label="Роль"
          value={role}
          onChange={setRole}
          options={ROLE_OPTIONS.map((o) => [o.value, o.label])}
        />
      )}
      {people.length > 0 ? (
        <ul className={styles.list}>
          {people.map((u) => (
            <li key={u.id} className={styles.row}>
              <UserAvatar
                username={u.username}
                displayName={u.display_name}
                avatarUrl={u.avatar_url}
                size="sm"
              />
              <span className={styles.name}>{u.display_name || u.username}</span>
              <button
                type="button"
                className={ui.quiet}
                disabled={inviteMutation.isPending}
                onClick={() => inviteMutation.mutate(u)}
                aria-label={`Додати ${u.display_name || u.username}`}
              >
                Додати
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={ui.hint}>
          {!searching
            ? 'Введи хоча б дві літери нікнейму.'
            : isFetching || debounced !== search.trim()
              ? 'Пошук…'
              : 'Нічого не знайдено'}
        </p>
      )}
    </>
  )
}
