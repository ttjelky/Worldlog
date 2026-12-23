import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import LogoutIcon from '@mui/icons-material/LogoutOutlined'
import PersonAddIcon from '@mui/icons-material/PersonAddAltOutlined'
import api from '../../../../api'
import { useAuth } from '../../../../authContext'
import { queryKeys } from '../../../../shared/api/queryKeys'
import UserAvatar from '../../../../shared/components/UserAvatar/UserAvatar'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { ItemWindow } from '../shared/ExpandableCard'
import { MoreMenu } from '../shared/ItemActions'
import sharedStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import AddParticipant from './AddParticipant'
import { ROLE_LABELS, ROLE_OPTIONS } from './participantMeta'
import styles from './ParticipantsSection.module.css'

function Person({ username, name, avatarUrl, note, children }) {
  return (
    <li className={styles.row}>
      <UserAvatar username={username} avatarUrl={avatarUrl} size="sm" />
      <Link to={`/app/profile/${username}`} className={styles.name}>
        {name || username}
      </Link>
      <span className={styles.note}>{note}</span>
      {children}
    </li>
  )
}

// Вікно «Команда»: хто має доступ, запити й додавання людей
export default function TeamWindow({ worldId, userRole, world, accent, onClose }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const { deleteItem } = useUndo()
  const { notify } = useFeedback()
  const isOwner = userRole === 'owner'
  const isEditor = userRole === 'editor' || isOwner

  const [adding, setAdding] = useState(false)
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
    deleteItem({
      id: participant.id,
      url: `/worlds/${worldId}/memberships/${participant.id}/`,
      queryKeys: [queryKeys.memberships(worldId)],
      message: `Учасника «${participant.username}» видалено`,
      nouns: ['учасник', 'учасники', 'учасників'],
    })
  }

  const changeRole = useMutation({
    mutationFn: ({ id, role }) => api.patch(`/worlds/${worldId}/memberships/${id}/`, { role }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.memberships(worldId) }),
    onError: () => notify('Не вдалося змінити роль'),
  })

  // Власник змінює ролі й прибирає людей, решта може лише піти сама
  const memberActions = (p) => {
    if (isOwner) {
      return [
        ...ROLE_OPTIONS.filter((o) => o.value !== p.role).map((o) => ({
          label: o.make,
          icon: <EditOutlinedIcon fontSize="small" />,
          onClick: () => changeRole.mutate({ id: p.id, role: o.value }),
        })),
        {
          label: 'Прибрати зі світу',
          icon: <DeleteOutlinedIcon fontSize="small" />,
          onClick: () => handleRemove(p),
          danger: true,
        },
      ]
    }
    if (p.user !== currentUser?.id) return []
    return [
      {
        label: 'Покинути світ',
        icon: <LogoutIcon fontSize="small" />,
        onClick: () => setLeaveTarget(p),
        danger: true,
      },
    ]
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
    <ItemWindow ariaLabel="Команда" onClose={onClose}>
      <div className={`${sharedStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
        <div className={ui.head}>
          <h3 className={`${ui.title} ${styles.title}`}>
            {adding ? 'Додати до команди' : 'Команда'}
          </h3>
        </div>

        {adding ? (
          <AddParticipant worldId={worldId} isOwner={isOwner} ownerId={world.owner} />
        ) : (
          <>
            {isOwner && pendingRequests.length > 0 && (
              <div>
                <h4 className={ui.label}>Просять доступ</h4>
                <ul className={styles.list}>
                  {pendingRequests.map((r) => (
                    <Person
                      key={r.id}
                      username={r.username}
                      name={r.display_name}
                      avatarUrl={r.avatar_url}
                    >
                      <button
                        type="button"
                        className={`${ui.primary} ${ui.iconBtn}`}
                        aria-label={`Прийняти ${r.username}`}
                        disabled={reviewBusy}
                        onClick={() => acceptAccessReq.mutate(r.id)}
                      >
                        <CheckIcon fontSize="small" />
                      </button>
                      <button
                        type="button"
                        className={`${ui.quiet} ${ui.iconBtn}`}
                        aria-label={`Відхилити ${r.username}`}
                        disabled={reviewBusy}
                        onClick={() => rejectAccessReq.mutate(r.id)}
                      >
                        <CloseIcon fontSize="small" />
                      </button>
                    </Person>
                  ))}
                </ul>
              </div>
            )}
            <ul className={styles.list}>
              <Person
                username={world.owner_username}
                avatarUrl={world.owner_avatar_url}
                note={ROLE_LABELS.owner}
              />
              {participants.map((p) => (
                <Person
                  key={p.id}
                  username={p.username}
                  name={p.display_name}
                  avatarUrl={p.avatar_url}
                  note={ROLE_LABELS[p.role] || p.role}
                >
                  <MoreMenu actions={memberActions(p)} label={`Дії: ${p.username}`} />
                </Person>
              ))}
            </ul>
            {isLoading && <p className={ui.hint}>Завантаження…</p>}
          </>
        )}

        {isEditor && (
          <div className={ui.foot}>
            {adding ? (
              <button type="button" className={ui.quiet} onClick={() => setAdding(false)}>
                До команди
              </button>
            ) : (
              <button type="button" className={ui.primary} onClick={() => setAdding(true)}>
                <PersonAddIcon fontSize="small" />
                Додати
              </button>
            )}
          </div>
        )}
      </div>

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
          <p className={styles.leaveText}>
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
    </ItemWindow>
  )
}
