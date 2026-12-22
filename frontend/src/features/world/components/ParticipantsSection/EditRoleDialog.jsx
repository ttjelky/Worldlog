import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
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
import UserAvatar from '../../../../shared/components/UserAvatar/UserAvatar'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import sharedStyles from '../shared/section.module.css'
import styles from './ParticipantsSection.module.css'
import { ROLE_OPTIONS } from './participantMeta'

export default function EditRoleDialog({ open, onClose, participant, worldId, accent }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [role, setRole] = useState(participant?.role || 'viewer')

  useEffect(() => {
    setRole(participant?.role || 'viewer')
  }, [participant])

  const updateMutation = useMutation({
    mutationFn: (payload) =>
      api.patch(`/worlds/${worldId}/memberships/${participant.id}/`, payload),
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
            <UserAvatar
              username={participant.username}
              avatarUrl={participant.avatar_url}
              size="sm"
            />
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
