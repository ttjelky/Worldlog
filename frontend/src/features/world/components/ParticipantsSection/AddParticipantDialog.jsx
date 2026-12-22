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

export default function AddParticipantDialog({ open, onClose, worldId, accent, isOwner = false }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim(), 300)
  const [role, setRole] = useState('viewer')
  const [selected, setSelected] = useState(null)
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

  const inviteMutation = useMutation({
    mutationFn: (payload) => api.post(`/worlds/${worldId}/memberships/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.memberships(worldId) })
      setSearch('')
      setRole('viewer')
      setSelected(null)
      onClose()
    },
    onError: (e) =>
      notify(
        e.response?.data?.detail ||
          e.response?.data?.non_field_errors?.[0] ||
          'Не вдалося додати учасника',
      ),
  })

  const handleSelect = (user) => {
    setSelected(user)
    setSearch(user.username)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!selected) return
    inviteMutation.mutate({ user: selected.id, role })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } } }}
    >
      <form onSubmit={handleSubmit}>
        <DialogTitle>Додати учасника</DialogTitle>
        <DialogContent>
          <div className={sharedStyles.formFields}>
            <TextField
              label="Пошук користувача"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setSelected(null)
              }}
              placeholder="Введіть ім'я користувача…"
              autoFocus
            />
            {search.length >= 2 && !selected && (
              <div className={styles.searchResults}>
                {isFetching && <p className={styles.searchHint}>Пошук…</p>}
                {!isFetching && results.length === 0 && (
                  <p className={styles.searchHint}>Нічого не знайдено</p>
                )}
                {results.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className={styles.searchItem}
                    onClick={() => handleSelect(u)}
                  >
                    <UserAvatar username={u.username} avatarUrl={u.avatar_url} size="xs" />
                    <span className={styles.searchName}>{u.username}</span>
                    {u.is_friend && <span className={styles.friendBadge}>Друг</span>}
                  </button>
                ))}
              </div>
            )}
            {selected && (
              <div className={styles.selectedUser}>
                <UserAvatar
                  username={selected.username}
                  avatarUrl={selected.avatar_url}
                  size="sm"
                />
                <span className={styles.selectedName}>{selected.username}</span>
                {selected.is_friend && <span className={styles.friendBadge}>Друг</span>}
              </div>
            )}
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
          </div>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={onClose} className={sharedStyles.dialogBtnCancel}>
            Скасувати
          </Button>
          <Button
            type="submit"
            className={sharedStyles.dialogBtnSubmit}
            disabled={!selected || inviteMutation.isPending}
          >
            {inviteMutation.isPending ? 'Додаємо…' : 'Додати'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
