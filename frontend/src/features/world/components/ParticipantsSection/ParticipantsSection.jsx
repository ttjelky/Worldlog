import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
  Check as CheckIcon,
  Close as CloseIcon,
  Logout as LogoutIcon,
  PersonAdd as PersonAddIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { useAuth } from '../../../../authContext'
import { queryKeys } from '../../../../shared/api/queryKeys'
import UserAvatar from '../../../../shared/components/UserAvatar/UserAvatar'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import sharedStyles from '../shared/section.module.css'
import styles from './ParticipantsSection.module.css'
import { ROLE_LABELS, ROLE_CHIP_CLASS } from './participantMeta'
import AddParticipantDialog from './AddParticipantDialog'
import EditRoleDialog from './EditRoleDialog'
import RemoveParticipantDialog from './RemoveParticipantDialog'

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
      navigate('/app', { replace: true })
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
          <IconButton size="small" aria-label="Додати учасника" onClick={() => setAddOpen(true)}>
            <PersonAddIcon fontSize="small" />
          </IconButton>
        )}
      </div>

      <div className={styles.list}>
        <div className={`${styles.row} ${styles.ownerRow}`}>
          <UserAvatar
            username={world.owner_username}
            avatarUrl={world.owner_avatar_url}
            size="sm"
          />
          <div className={styles.info}>
            <Link
              to={`/app/profile/${world.owner_username}`}
              className={styles.name}
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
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
              <Link
                to={`/app/profile/${p.username}`}
                className={styles.name}
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                {p.display_name || p.username}
              </Link>
              <div className={`${styles.roleChip} ${ROLE_CHIP_CLASS[p.role] || ''}`}>
                {ROLE_LABELS[p.role] || p.role}
              </div>
            </div>
            {isOwner && (
              <div className={styles.actions}>
                <IconButton
                  size="small"
                  aria-label={`Змінити роль ${p.username}`}
                  onClick={() => setEditTarget(p)}
                >
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label={`Видалити ${p.username}`}
                  onClick={() => setRemoveTarget(p)}
                >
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
          <span className={styles.accessTitle}>Вхідні запити ({pendingRequests.length})</span>
          <div className={styles.list}>
            {pendingRequests.map((r) => (
              <div key={r.id} className={styles.row}>
                <UserAvatar username={r.username} avatarUrl={r.avatar_url} size="sm" />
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
        ownerId={world.owner}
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
        slotProps={{
          paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
        }}
      >
        <DialogTitle>Покинути світ?</DialogTitle>
        <DialogContent>
          <p className={styles.removeText}>
            Ви впевнені, що хочете покинути світ <strong>{world.name}</strong>? Ви втратите доступ
            до нього.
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
