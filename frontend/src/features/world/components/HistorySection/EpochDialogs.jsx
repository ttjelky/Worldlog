import { useEffect, useState } from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import sharedStyles from '../shared/section.module.css'
import { TITLE_MAX } from './historyMeta'

export function EpochDialog({ open, onClose, onSubmit, accent, editing = null }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  useEffect(() => {
    if (open) {
      setName(editing?.name || '')
      setDescription(editing?.description || '')
    }
  }, [open, editing])
  const submit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit(name.trim(), description.trim())
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
      }}
    >
      <form onSubmit={submit}>
        <DialogTitle>{editing ? 'Редагувати розділ' : 'Новий розділ'}</DialogTitle>
        <DialogContent>
          <div className={sharedStyles.formFields}>
            <TextField
              label="Назва розділу"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              required
              fullWidth
              slotProps={{ htmlInput: { maxLength: TITLE_MAX } }}
            />
            <TextField
              label="Опис (необов'язково)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              multiline
              minRows={2}
              fullWidth
            />
          </div>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={onClose} className={sharedStyles.dialogBtnCancel}>
            Скасувати
          </Button>
          <Button type="submit" className={sharedStyles.dialogBtnSubmit}>
            {editing ? 'Зберегти' : 'Створити'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export function CloseEpochDialog({ open, onClose, epoch, onSubmit, accent }) {
  const [name, setName] = useState('')
  useEffect(() => {
    if (open) setName('')
  }, [open])
  const submit = (e) => {
    e.preventDefault()
    onSubmit(name.trim())
    setName('')
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
      }}
    >
      <form onSubmit={submit}>
        <DialogTitle>Завершити розділ «{epoch?.name}»</DialogTitle>
        <DialogContent>
          <div className={sharedStyles.formFields}>
            <TextField
              label="Назва наступного розділу (необов'язково)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              fullWidth
              helperText="Залиш порожнім, щоб просто завершити розділ без створення нового"
              slotProps={{ htmlInput: { maxLength: TITLE_MAX } }}
            />
          </div>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={onClose} className={sharedStyles.dialogBtnCancel}>
            Скасувати
          </Button>
          <Button type="submit" className={sharedStyles.dialogBtnSubmit}>
            {name.trim() ? 'Завершити й почати новий' : 'Завершити розділ'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
