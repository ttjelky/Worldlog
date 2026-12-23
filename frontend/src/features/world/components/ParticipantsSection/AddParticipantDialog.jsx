import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useDebouncedValue } from '../../../../shared/hooks/useDebouncedValue'
import UserAvatar from '../../../../shared/components/UserAvatar/UserAvatar'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import sharedStyles from '../shared/section.module.css'
import styles from './ParticipantsSection.module.css'
import { ROLE_OPTIONS } from './participantMeta'

export default function AddParticipantDialog({
  open,
  onClose,
  worldId,
  accent,
  isOwner = false,
  ownerId,
}) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim(), 300)
  const [role, setRole] = useState('viewer')
  const availableRoles = isOwner ? ROLE_OPTIONS : ROLE_OPTIONS.filter((o) => o.value === 'viewer')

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
    enabled: open,
  })
  const { data: members = [] } = useQuery({
    queryKey: queryKeys.memberships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/memberships/`).then((r) => r.data),
    enabled: open,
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
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } } }}
    >
      <DialogTitle>Додати учасника</DialogTitle>
      <DialogContent>
        <div className={sharedStyles.formFields}>
          <TextField
            select
            label="Роль"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            helperText={!isOwner ? 'Лише власник може призначати роль редактора' : undefined}
          >
            {availableRoles.map((o) => (
              <MenuItem key={o.value} value={o.value}>
                {o.label} — {o.desc}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Знайти за нікнеймом"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {people.length > 0 ? (
            <div className={styles.searchResults}>
              {people.map((u) => (
                <div key={u.id} className={styles.searchItem}>
                  <UserAvatar username={u.username} avatarUrl={u.avatar_url} size="xs" />
                  <span className={styles.searchName}>{u.display_name || u.username}</span>
                  {searching && u.is_friend && <span className={styles.searchHint}>друг</span>}
                  <Button
                    className={`${sharedStyles.dialogBtnSubmit} ${styles.addBtn}`}
                    disabled={inviteMutation.isPending}
                    onClick={() => inviteMutation.mutate(u)}
                    aria-label={`Додати ${u.username}`}
                  >
                    Додати
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className={styles.searchHint}>
              {!searching
                ? 'Шукай гравців за нікнеймом. Друзі, яких тут ще немає, зʼявляться самі.'
                : isFetching || debounced !== search.trim()
                  ? 'Пошук…'
                  : 'Нічого не знайдено'}
            </p>
          )}
        </div>
      </DialogContent>
      <DialogActions className={sharedStyles.dialogActions}>
        <Button onClick={onClose} className={sharedStyles.dialogBtnCancel}>
          Готово
        </Button>
      </DialogActions>
    </Dialog>
  )
}
