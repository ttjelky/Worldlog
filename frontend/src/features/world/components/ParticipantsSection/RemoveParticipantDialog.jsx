import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import sharedStyles from '../shared/section.module.css'
import styles from './ParticipantsSection.module.css'

export default function RemoveParticipantDialog({ open, onClose, participant, onDelete, accent }) {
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
          Ви впевнені, що хочете видалити <strong>{participant.username}</strong> зі світу? Цей
          користувач більше не матиме доступу до світу.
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
