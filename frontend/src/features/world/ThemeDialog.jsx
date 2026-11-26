import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { useFeedback } from '../../shared/feedback/FeedbackProvider'
import ThemeSelector from '../../shared/components/ThemeSelector/ThemeSelector'
import sharedStyles from './components/shared/section.module.css'
import { DEFAULT_THEME_ID, themeDialogStyle } from './themes'

export default function ThemeDialog({ open, onClose, world, worldId }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [theme, setTheme] = useState(DEFAULT_THEME_ID)

  useEffect(() => {
    if (world) setTheme(world.theme || DEFAULT_THEME_ID)
  }, [world])

  const updateTheme = useMutation({
    mutationFn: () => api.patch(`/worlds/${worldId}/`, { theme }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
      onClose()
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося змінити тему')
    },
  })

  const submit = (e) => {
    e.preventDefault()
    updateTheme.mutate()
  }

  const paperStyle = themeDialogStyle(world?.theme)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { className: sharedStyles.dialogPaper, style: paperStyle } }}
    >
      <form onSubmit={submit}>
        <DialogTitle>Тема світу</DialogTitle>
        <DialogContent>
          <ThemeSelector value={theme} onChange={setTheme} />
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={onClose} className={sharedStyles.dialogBtnCancel}>
            Скасувати
          </Button>
          <Button
            type="submit"
            className={sharedStyles.dialogBtnSubmit}
            disabled={updateTheme.isPending || theme === (world?.theme || DEFAULT_THEME_ID)}
          >
            Зберегти
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
