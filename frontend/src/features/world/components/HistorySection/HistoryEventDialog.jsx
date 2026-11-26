import { useRef } from 'react'
import {
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  TextField,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import StarIcon from '@mui/icons-material/Star'
import StarBorderIcon from '@mui/icons-material/StarBorder'
import sharedStyles from '../shared/section.module.css'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import { eventTypes } from './historyMeta'
import styles from './HistorySection.module.css'

export default function HistoryEventDialog({
  open,
  onClose,
  onSubmit,
  worldId,
  accent,
  editing,
  form,
  setForm,
  epochs,
  players,
  availablePlayers,
  pendingImage,
  setPendingImage,
  removeImage,
  setRemoveImage,
  onAddParticipant,
  onRemoveParticipant,
}) {
  const photoInputRef = useRef(null)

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
      <form onSubmit={onSubmit}>
        <DialogTitle>{editing ? 'Редагувати подію' : 'Нова подія'}</DialogTitle>
        <DialogContent>
          <div className={sharedStyles.formFields}>
            <div className={styles.titleRow}>
              <div className={styles.titleField}>
                <LocationRichTextEditor
                  worldId={worldId}
                  label="Заголовок"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  required
                  autoFocus
                />
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    setPendingImage({ file, url: URL.createObjectURL(file) })
                    setRemoveImage(false)
                  }
                  e.target.value = ''
                }}
              />
              <Button
                size="small"
                startIcon={<ImageOutlinedIcon />}
                onClick={() => photoInputRef.current?.click()}
                title={pendingImage ? 'Замінити зображення' : 'Додати зображення'}
              >
                {pendingImage ? 'Замінити зображення' : 'Додати зображення'}
              </Button>
            </div>
            <LocationRichTextEditor
              worldId={worldId}
              label="Опис"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              multiline
              minRows={2}
            />
            <TextField
              select
              label="Тип події"
              value={form.event_type}
              onChange={(e) => setForm((f) => ({ ...f, event_type: e.target.value }))}
            >
              {eventTypes.map(([v, label]) => (
                <MenuItem key={v} value={v}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <div className={styles.coordRow}>
              {['x', 'y', 'z'].map((c) => (
                <TextField
                  key={c}
                  label={c.toUpperCase()}
                  type="number"
                  value={form[`coord_${c}`]}
                  onChange={(e) => setForm((f) => ({ ...f, [`coord_${c}`]: e.target.value }))}
                  className={styles.coordField}
                />
              ))}
            </div>
            <TextField
              label="Реальна дата"
              type="date"
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Ігровий день"
              type="number"
              value={form.game_day}
              onChange={(e) => setForm((f) => ({ ...f, game_day: e.target.value }))}
            />
            <TextField
              select
              label="Розділ"
              value={form.epoch || ''}
              onChange={(e) => setForm((f) => ({ ...f, epoch: e.target.value }))}
            >
              {epochs.map((ep) => (
                <MenuItem key={ep.id} value={ep.id} disabled={!editing && !ep.is_active}>
                  {ep.name}
                  {ep.is_active ? ' (активний)' : ' (завершений)'}
                </MenuItem>
              ))}
              {epochs.length === 0 && <MenuItem value="">— розділів поки немає —</MenuItem>}
            </TextField>
            <div className={styles.metaRow}>
              <Button
                size="small"
                startIcon={form.is_important ? <StarIcon /> : <StarBorderIcon />}
                onClick={() => setForm((f) => ({ ...f, is_important: !f.is_important }))}
                aria-pressed={form.is_important}
                title="Позначити подію як важливу"
                className={`${styles.importantBtn} ${form.is_important ? styles.importantBtnActive : ''}`}
              >
                Важлива подія
              </Button>
              <TextField
                select
                label="Учасники"
                value=""
                onChange={(e) => {
                  if (e.target.value) onAddParticipant(e.target.value)
                }}
                className={styles.participantSelect}
                disabled={availablePlayers.length === 0}
                helperText={
                  players.length === 0
                    ? 'Спочатку додай гравців у картці «Гравці»'
                    : 'Обери гравця зі списку'
                }
              >
                {availablePlayers.map((n) => (
                  <MenuItem key={n} value={n}>
                    {n}
                  </MenuItem>
                ))}
                {availablePlayers.length === 0 && (
                  <MenuItem value="" disabled>
                    {players.length === 0 ? 'Гравців поки немає' : 'Усіх уже додано'}
                  </MenuItem>
                )}
              </TextField>
            </div>
            {form.participants.length > 0 && (
              <div className={styles.participants}>
                {form.participants.map((p, i) => (
                  <Chip
                    key={`${p}-${i}`}
                    label={p}
                    size="small"
                    onDelete={() => onRemoveParticipant(p)}
                    deleteIcon={<CloseIcon fontSize="small" />}
                    className={styles.participantChip}
                  />
                ))}
              </div>
            )}
            {(pendingImage?.url || (editing?.image_url && !removeImage)) && (
              <div className={styles.pendingPhoto}>
                <img
                  src={pendingImage?.url || editing?.image_url}
                  alt={pendingImage?.url ? 'Превʼю' : 'Поточне фото'}
                />
                <IconButton
                  size="small"
                  aria-label={pendingImage?.url ? 'Прибрати фото' : 'Видалити поточне фото'}
                  onClick={() => {
                    if (pendingImage?.url) setPendingImage(null)
                    else setRemoveImage(true)
                  }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </div>
            )}
            {editing?.image_url && removeImage && !pendingImage?.url && (
              <p className={styles.photoRemovedHint}>Фото буде видалено після збереження</p>
            )}
          </div>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={onClose} className={sharedStyles.dialogBtnCancel}>
            Скасувати
          </Button>
          <Button type="submit" className={sharedStyles.dialogBtnSubmit}>
            Зберегти
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
