import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { useUndo } from '../../shared/undo/UndoProvider'
import { useFeedback } from '../../shared/feedback/FeedbackProvider'
import sharedStyles from './components/shared/section.module.css'
import { themeDialogStyle } from './themes'

export default function WorldEditDialog({ open, onClose, world, worldId }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { notify } = useFeedback()
  const { deleteWorld } = useUndo()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [form, setForm] = useState({
    name: '',
    description: '',
    seed: '',
    start_date: '',
    game_version: '',
    server_address: '',
    is_public: false,
  })

  useEffect(() => {
    if (open && world) {
      setForm({
        name: world.name || '',
        description: world.description || '',
        seed: world.seed || '',
        start_date: world.start_date || '',
        game_version: world.game_version || '',
        server_address: world.server_address || '',
        is_public: world.is_public || false,
      })
    }
  }, [open, world])

  const updateMutation = useMutation({
    mutationFn: () =>
      api.patch(`/worlds/${worldId}/`, {
        ...form,
        // Порожній рядок дати DRF відхиляє 400-м; порожнє поле — це null
        start_date: form.start_date || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
      onClose()
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося оновити світ')
    },
  })

  const submit = (e) => {
    e.preventDefault()
    if (updateMutation.isPending) return
    updateMutation.mutate()
  }

  const paperStyle = themeDialogStyle(world?.theme)

  return (
    <>
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { className: sharedStyles.dialogPaper, style: paperStyle } }}
    >
      <form onSubmit={submit}>
        <DialogTitle>Редагувати світ</DialogTitle>
        <DialogContent>
          <div className={sharedStyles.formFields}>
            <TextField
              label="Назва світу"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
            <TextField
              label="Опис"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              multiline
              minRows={2}
              maxRows={3}
            />
            <TextField
              label="Сід (seed)"
              value={form.seed}
              onChange={(e) => setForm((f) => ({ ...f, seed: e.target.value }))}
            />
            <TextField
              label="Версія гри"
              value={form.game_version}
              onChange={(e) => setForm((f) => ({ ...f, game_version: e.target.value }))}
              placeholder="напр. 1.21.4"
            />
            <TextField
              label="Адреса сервера"
              value={form.server_address}
              onChange={(e) => setForm((f) => ({ ...f, server_address: e.target.value }))}
              placeholder="play.example.com"
            />
            <TextField
              label="Дата початку"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={!!form.is_public}
                onChange={(e) => setForm((f) => ({ ...f, is_public: e.target.checked }))}
              />
              Публічний світ (відкритий для перегляду в пошуку)
            </label>
          </div>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button
            onClick={() => setConfirmDelete(true)}
            startIcon={<DeleteOutlinedIcon />}
            className={sharedStyles.dialogBtnCancel}
            disabled={updateMutation.isPending}
          >
            Видалити світ
          </Button>
          <div style={{ flex: 1 }} />
          <Button
            onClick={onClose}
            className={sharedStyles.dialogBtnCancel}
            disabled={updateMutation.isPending}
          >
            Скасувати
          </Button>
          <Button
            type="submit"
            className={sharedStyles.dialogBtnSubmit}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Збереження…' : 'Зберегти'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>

    <Dialog
      open={confirmDelete}
      onClose={() => setConfirmDelete(false)}
      maxWidth="xs"
      slotProps={{ paper: { className: sharedStyles.dialogPaper, style: paperStyle } }}
    >
      <DialogTitle>Видалити світ?</DialogTitle>
      <DialogContent>
        <p style={{ margin: 0 }}>
          Світ <strong>{world?.name}</strong> та всі його записи буде видалено.
        </p>
      </DialogContent>
      <DialogActions className={sharedStyles.dialogActions}>
        <Button onClick={() => setConfirmDelete(false)} className={sharedStyles.dialogBtnCancel}>
          Скасувати
        </Button>
        <Button
          onClick={() => {
            setConfirmDelete(false)
            onClose()
            deleteWorld({ id: worldId, name: world?.name })
            navigate('/app')
          }}
          className={sharedStyles.dialogBtnSubmit}
        >
          Видалити
        </Button>
      </DialogActions>
    </Dialog>
    </>
  )
}
