import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import sharedStyles from '../shared/section.module.css'
import { priorities } from './todoMeta'

export default function TodoEditDialog({
  open,
  onClose,
  onSubmit,
  saving,
  worldId,
  accent,
  form,
  setForm,
  projects,
  players,
}) {
  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
      }}
    >
      <form onSubmit={onSubmit}>
        <DialogTitle>Редагувати завдання</DialogTitle>
        <DialogContent>
          <div className={sharedStyles.formFields}>
            <LocationRichTextEditor
              worldId={worldId}
              label="Назва"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
              autoFocus
            />
            <LocationRichTextEditor
              worldId={worldId}
              label="Опис"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              multiline
              minRows={2}
            />
            <TextField
              label="Пріоритет"
              select
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
            >
              {Object.entries(priorities).map(([k, v]) => (
                <MenuItem key={k} value={k}>
                  {v[1]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Дедлайн (необов'язково)"
              type="date"
              value={form.due_date || ''}
              onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Проєкт (необов'язково)"
              select
              value={form.project || ''}
              onChange={(e) => setForm((f) => ({ ...f, project: e.target.value }))}
            >
              <MenuItem value="">Без проєкту</MenuItem>
              {projects.map((p) => (
                <MenuItem key={p.id} value={String(p.id)}>
                  {p.title}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Виконавець (необов'язково)"
              select
              value={form.assigned_player || ''}
              onChange={(e) => setForm((f) => ({ ...f, assigned_player: e.target.value }))}
            >
              <MenuItem value="">Не призначено</MenuItem>
              {players.map((pl) => (
                <MenuItem key={pl.id} value={String(pl.id)}>
                  {pl.nickname}
                </MenuItem>
              ))}
            </TextField>
          </div>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={onClose} className={sharedStyles.dialogBtnCancel} disabled={saving}>
            Скасувати
          </Button>
          <Button type="submit" className={sharedStyles.dialogBtnSubmit} disabled={saving}>
            {saving ? 'Збереження…' : 'Зберегти'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
