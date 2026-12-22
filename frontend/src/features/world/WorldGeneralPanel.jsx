import { useId } from 'react'
import { Button, Switch, TextField } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import styles from './WorldEditDialog.module.css'

// Вкладка «Основне» в налаштуваннях світу.
export default function WorldGeneralPanel({ form, setForm, saving, onRequestDelete }) {
  const publicSwitchId = useId()

  return (
    <div className={styles.panelInner}>
      <div className={styles.groupCard}>
        <p className={styles.groupTitle}>Про світ</p>
        <TextField
          label="Назва світу"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="напр. Аметистова долина"
          required
          fullWidth
        />
        <TextField
          label="Опис"
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="Коротко про світ, правила або атмосферу…"
          multiline
          minRows={2}
          maxRows={4}
          fullWidth
        />
      </div>

      <div className={styles.groupCard}>
        <p className={styles.groupTitle}>Параметри Minecraft</p>
        <div className={styles.fieldGrid}>
          <TextField
            label="Сід (seed)"
            value={form.seed}
            onChange={(e) => setForm((f) => ({ ...f, seed: e.target.value }))}
            placeholder="напр. -4829104821"
            fullWidth
          />
          <TextField
            label="Версія гри"
            value={form.game_version}
            onChange={(e) => setForm((f) => ({ ...f, game_version: e.target.value }))}
            placeholder="напр. 1.21.4"
            fullWidth
          />
          <TextField
            label="Адреса сервера"
            value={form.server_address}
            onChange={(e) => setForm((f) => ({ ...f, server_address: e.target.value }))}
            placeholder="play.example.com"
            fullWidth
          />
          <TextField
            label="Дата початку"
            type="date"
            value={form.start_date}
            onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
        </div>
      </div>

      <div className={styles.groupCard}>
        <p className={styles.groupTitle}>Доступність</p>
        <div className={styles.switchRow}>
          <label htmlFor={publicSwitchId} className={styles.switchText}>
            <span className={styles.switchTitle}>Публічний світ</span>
            <span className={styles.switchHint}>
              Відкритий для перегляду в пошуку та за публічним посиланням у режимі читання.
            </span>
          </label>
          <Switch
            id={publicSwitchId}
            checked={Boolean(form.is_public)}
            onChange={(e) => setForm((f) => ({ ...f, is_public: e.target.checked }))}
            className={styles.publicSwitch}
          />
        </div>
      </div>

      <div className={styles.dangerCard}>
        <div className={styles.dangerText}>
          <h4 className={styles.dangerTitle}>Небезпечна зона</h4>
          <p className={styles.dangerHint}>
            Видалення світу прибере всі локації, історію, задачі, нотатки та вікі-сторінки.
          </p>
        </div>
        <Button
          type="button"
          onClick={onRequestDelete}
          startIcon={<DeleteOutlinedIcon fontSize="small" />}
          className={styles.dangerBtn}
          disabled={saving}
        >
          Видалити світ
        </Button>
      </div>
    </div>
  )
}
