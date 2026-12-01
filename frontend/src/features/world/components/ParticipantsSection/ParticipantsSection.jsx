import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  TextField,
} from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Check as CheckIcon, Close as CloseIcon, Logout as LogoutIcon, PersonAdd as PersonAddIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { useAuth } from '../../../../auth'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useDebouncedValue } from '../../../../shared/hooks/useDebouncedValue'
import UserAvatar from '../../../../shared/components/UserAvatar/UserAvatar'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import sharedStyles from '../shared/section.module.css'
import styles from './ParticipantsSection.module.css'

const ROLE_OPTIONS = [
  { value: 'editor', label: 'Редактор', desc: 'Може додавати та змінювати дані' },
  { value: 'viewer', label: 'Глядач', desc: 'Лише перегляд' },
]

const ROLE_LABELS = {
  owner: 'Власник',
  editor: 'Редактор',
  viewer: 'Глядач',
}

const ROLE_CHIP_CLASS = {
  owner: styles.roleOwner,
  editor: styles.roleEditor,
  viewer: styles.roleViewer,
}

export function WorldAccessList({ worldId, userRole, world, accent, hideHeader = false }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const { deleteItem } = useUndo()
  const { notify } = useFeedback()
  const isOwner = userRole === 'owner'
  const isEditor = userRole === 'editor' || isOwner

  const [addOpen, setAddOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [removeTarget, setRemoveTarget] = useState(null)
  const [leaveTarget, setLeaveTarget] = useState(null)

  const leaveWorldMutation = useMutation({
    mutationFn: (membershipId) => api.delete(`/worlds/${worldId}/memberships/${membershipId}/`),
    onSuccess: () => {
      setLeaveTarget(null)
      qc.invalidateQueries({ queryKey: queryKeys.worlds() })
      notify('Ви покинули світ')
      navigate('/app/worlds', { replace: true })
    },
    onError: () => notify('Не вдалося покинути світ'),
  })

  const { data: participants = [], isLoading } = useQuery({
    queryKey: queryKeys.memberships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/memberships/`).then((r) => r.data),
  })

  // Черга вхідних запитів на доступ — лише для власника
  const { data: accessRequests = [] } = useQuery({
    queryKey: queryKeys.accessRequests(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/access-requests/`).then((r) => r.data),
    enabled: isOwner,
  })
  const pendingRequests = accessRequests.filter((r) => r.status === 'pending')

  const handleRemove = (participant) => {
    setRemoveTarget(null)
    deleteItem({
      id: participant.id,
      url: `/worlds/${worldId}/memberships/${participant.id}/`,
      queryKeys: [queryKeys.memberships(worldId)],
      message: `Учасника «${participant.username}» видалено`,
      nouns: ['учасник', 'учасники', 'учасників'],
    })
  }

  const reviewAccess = (id, action) =>
    api.post(`/world-access-requests/${id}/${action}/`).then(() => {
      qc.invalidateQueries({ queryKey: queryKeys.accessRequests(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.memberships(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.notifications() })
    })
  const acceptAccessReq = useMutation({
    mutationFn: (id) => reviewAccess(id, 'accept'),
    onError: () => notify('Не вдалося прийняти запит'),
  })
  const rejectAccessReq = useMutation({
    mutationFn: (id) => reviewAccess(id, 'reject'),
    onError: () => notify('Не вдалося відхилити запит'),
  })
  const reviewBusy = acceptAccessReq.isPending || rejectAccessReq.isPending

  return (
    <div className={styles.access}>
      <div className={styles.accessHeader}>
        {!hideHeader ? (
          <span className={styles.accessTitle}>Команда та доступ ({participants.length + 1})</span>
        ) : (
          <span className={styles.accessTitle}>Учасники</span>
        )}
        {isEditor && (
          <IconButton
            size="small"
            aria-label="Додати учасника"
            onClick={() => setAddOpen(true)}
          >
            <PersonAddIcon fontSize="small" />
          </IconButton>
        )}
      </div>

      <div className={styles.list}>
        <div className={`${styles.row} ${styles.ownerRow}`}>
          <UserAvatar username={world.owner_username} avatarUrl={world.owner_avatar_url} size="sm" />
          <div className={styles.info}>
            <Link to={`/app/profile/${world.owner_username}`} className={styles.name} style={{ textDecoration: 'none', color: 'inherit' }}>
              {world.owner_username}
            </Link>
            <div className={`${styles.roleChip} ${styles.roleOwner}`}>Власник</div>
          </div>
        </div>
        {isLoading && <p className={styles.searchHint}>Завантаження учасників…</p>}
        {participants.map((p) => (
          <div key={p.id} className={styles.row}>
            <UserAvatar username={p.username} avatarUrl={p.avatar_url} size="sm" />
            <div className={styles.info}>
              <Link to={`/app/profile/${p.username}`} className={styles.name} style={{ textDecoration: 'none', color: 'inherit' }}>
                {p.display_name || p.username}
              </Link>
              <div className={`${styles.roleChip} ${ROLE_CHIP_CLASS[p.role] || ''}`}>
                {ROLE_LABELS[p.role] || p.role}
              </div>
            </div>
            {isOwner && (
              <div className={styles.actions}>
                <IconButton size="small" aria-label={`Змінити роль ${p.username}`} onClick={() => setEditTarget(p)}>
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" aria-label={`Видалити ${p.username}`} onClick={() => setRemoveTarget(p)}>
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              </div>
            )}
            {!isOwner && p.user === currentUser?.id && (
              <div className={styles.actions}>
                <IconButton
                  size="small"
                  aria-label="Покинути світ"
                  title="Покинути світ"
                  onClick={() => setLeaveTarget(p)}
                >
                  <LogoutIcon fontSize="small" />
                </IconButton>
              </div>
            )}
          </div>
        ))}
      </div>

      {isOwner && pendingRequests.length > 0 && (
        <div className={styles.requestsBlock}>
          <span className={styles.accessTitle}>
            Вхідні запити ({pendingRequests.length})
          </span>
          <div className={styles.list}>
            {pendingRequests.map((r) => (
              <div key={r.id} className={styles.row}>
                <UserAvatar
                  username={r.username}
                  avatarUrl={r.avatar_url}
                  size="sm"
                />
                <div className={styles.info}>
                  <div className={styles.name}>{r.display_name || r.username}</div>
                  <div className={styles.roleChip}>Просить доступ</div>
                </div>
                <div className={styles.actions}>
                  <IconButton
                    size="small"
                    aria-label={`Прийняти ${r.username}`}
                    disabled={reviewBusy}
                    onClick={() => acceptAccessReq.mutate(r.id)}
                  >
                    <CheckIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label={`Відхилити ${r.username}`}
                    disabled={reviewBusy}
                    onClick={() => rejectAccessReq.mutate(r.id)}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <AddParticipantDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        worldId={worldId}
        accent={accent}
        isOwner={isOwner}
      />
      <EditRoleDialog
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        participant={editTarget}
        worldId={worldId}
        accent={accent}
      />
      <RemoveParticipantDialog
        open={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        participant={removeTarget}
        accent={accent}
        onDelete={() => handleRemove(removeTarget)}
      />
      <Dialog
        open={!!leaveTarget}
        onClose={() => setLeaveTarget(null)}
        maxWidth="xs"
        slotProps={{ paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } } }}
      >
        <DialogTitle>Покинути світ?</DialogTitle>
        <DialogContent>
          <p className={styles.removeText}>
            Ви впевнені, що хочете покинути світ <strong>{world.name}</strong>? Ви втратите доступ до нього.
          </p>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={() => setLeaveTarget(null)} className={sharedStyles.dialogBtnCancel}>
            Скасувати
          </Button>
          <Button
            onClick={() => leaveTarget && leaveWorldMutation.mutate(leaveTarget.id)}
            disabled={leaveWorldMutation.isPending}
            className={sharedStyles.dialogBtnSubmit}
            sx={{ background: '#A63C39 !important' }}
          >
            {leaveWorldMutation.isPending ? 'Виходимо…' : 'Покинути'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

function AddParticipantDialog({ open, onClose, worldId, accent, isOwner = false }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search.trim(), 300)
  const [role, setRole] = useState('viewer')
  const [selected, setSelected] = useState(null)
  const availableRoles = isOwner
    ? ROLE_OPTIONS
    : ROLE_OPTIONS.filter((o) => o.value === 'viewer')

  const { data: results = [], isFetching } = useQuery({
    queryKey: queryKeys.participantSearch(worldId, debounced),
    queryFn: () =>
      api.get(`/worlds/${worldId}/participants/search/`, { params: { q: debounced } }).then((r) => r.data),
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
    onError: (e) => notify(e.response?.data?.detail || e.response?.data?.non_field_errors?.[0] || 'Не вдалося додати учасника'),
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
                <UserAvatar username={selected.username} avatarUrl={selected.avatar_url} size="sm" />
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

function EditRoleDialog({ open, onClose, participant, worldId, accent }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [role, setRole] = useState(participant?.role || 'viewer')

  useEffect(() => {
    setRole(participant?.role || 'viewer')
  }, [participant])

  const updateMutation = useMutation({
    mutationFn: (payload) => api.patch(`/worlds/${worldId}/memberships/${participant.id}/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.memberships(worldId) })
      onClose()
    },
    onError: () => notify('Не вдалося змінити роль'),
  })

  if (!participant) return null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{ paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } } }}
    >
      <DialogTitle>Змінити роль</DialogTitle>
      <DialogContent>
        <div className={sharedStyles.formFields}>
          <div className={styles.selectedUser}>
            <UserAvatar username={participant.username} avatarUrl={participant.avatar_url} size="sm" />
            <span className={styles.selectedName}>{participant.username}</span>
          </div>
          <TextField
            select
            label="Нова роль"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {ROLE_OPTIONS.map((o) => (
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
          onClick={() => updateMutation.mutate({ role })}
          className={sharedStyles.dialogBtnSubmit}
          disabled={updateMutation.isPending || role === participant.role}
        >
          {updateMutation.isPending ? 'Зберігаємо…' : 'Зберегти'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function RemoveParticipantDialog({ open, onClose, participant, onDelete, accent }) {
  if (!participant) return null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      slotProps={{ paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } } }}
    >
      <DialogTitle>Видалити учасника?</DialogTitle>
      <DialogContent>
        <p className={styles.removeText}>
          Ви впевнені, що хочете видалити <strong>{participant.username}</strong> зі світу?
          Цей користувач більше не матиме доступу до світу.
        </p>
      </DialogContent>
      <DialogActions className={sharedStyles.dialogActions}>
        <Button onClick={onClose} className={sharedStyles.dialogBtnCancel}>
          Скасувати
        </Button>
        <Button
          onClick={() => onDelete(participant.id)}
          className={sharedStyles.dialogBtnSubmit}
          sx={{ background: '#A63C39 !important' }}
        >
          Видалити
        </Button>
      </DialogActions>
    </Dialog>
  )
}
