import { useEffect, useRef, useState } from 'react'
import sharedStyles from '../shared/section.module.css'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import styles from './PlayersSection.module.css'
import {
  playerStatus,
  entityTypes,
  ROLE_NOTE_MAX,
  cleanName,
  roleTextStyle,
  fieldInputStyle,
} from './playerMeta'
import PlayerAvatar from './PlayerAvatar'

export default function PlayerEditor({
  worldId,
  locations,
  accent,
  form,
  setForm,
  saving,
  isNew,
  currentAvatarUrl,
  onSave,
  onCancel,
}) {
  const { notify } = useFeedback()
  const fileRef = useRef(null)
  const [preview, setPreview] = useState(null)
  useEffect(() => {
    if (!(form.avatar instanceof File)) {
      setPreview(null)
      return undefined
    }
    const url = URL.createObjectURL(form.avatar)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [form.avatar])

  const mcFallback = (form.minecraft_username || '').trim()
    ? `https://mc-heads.net/avatar/${encodeURIComponent(form.minecraft_username.trim())}/64`
    : null
  const shownAvatar = preview || (!form.clearAvatar ? currentAvatarUrl : null) || mcFallback
  const hasCustomAvatar = Boolean(preview || (!form.clearAvatar && currentAvatarUrl))
  const roleLen = (form.role_note || '').length
  const canSave = cleanName(form.nickname).length > 0 && roleLen <= ROLE_NOTE_MAX && !saving

  const submit = (e) => {
    e.preventDefault()
    if (canSave) onSave()
  }
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (canSave) onSave()
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    setForm((f) => ({ ...f, avatar: file, clearAvatar: false }))
  }

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <form onSubmit={submit} onKeyDown={onKeyDown} className={styles.editorForm}>
        <div className={styles.avatarBlock}>
          <PlayerAvatar src={shownAvatar} name={form.nickname} size="lg" dead={false} />
          <div className={styles.avatarBtns}>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              aria-label="Обрати аватар"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className={styles.avatarBtn}
              onClick={() => fileRef.current?.click()}
            >
              {hasCustomAvatar ? 'Змінити' : 'Додати фото'}
            </button>
            {hasCustomAvatar && (
              <button
                type="button"
                className={styles.avatarBtnDanger}
                onClick={() => {
                  if (fileRef.current) fileRef.current.value = ''
                  setForm((f) => ({ ...f, avatar: null, clearAvatar: true }))
                }}
              >
                Прибрати
              </button>
            )}
          </div>
        </div>

        <div className={styles.detailsHead}>
          <input
            type="text"
            aria-label="Нікнейм персонажа"
            value={form.nickname}
            onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
            autoFocus
            maxLength={100}
            placeholder="Імʼя або нікнейм"
            style={{
              width: '100%',
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: 'clamp(24px, 4vw, 34px)',
              fontWeight: 500,
              letterSpacing: '-0.03em',
              lineHeight: 1.15,
              color: 'var(--card-ink)',
              fontFamily: 'inherit',
            }}
          />
        </div>

        <div className={styles.statusSeg} role="group" aria-label="Тип персонажа">
          {Object.entries(entityTypes).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={(form.entity_type || 'player') === value}
              className={`${styles.statusFilterChip} ${
                (form.entity_type || 'player') === value ? styles.statusFilterChipActive : ''
              }`}
              onClick={() => setForm((f) => ({ ...f, entity_type: value }))}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 10,
          }}
        >
          <input
            type="text"
            aria-label="Minecraft-нік (для скіна)"
            value={form.minecraft_username}
            onChange={(e) => setForm((f) => ({ ...f, minecraft_username: e.target.value }))}
            maxLength={64}
            placeholder="MC-нік (для авто-скіна)"
            style={fieldInputStyle}
          />
          <input
            type="text"
            aria-label="Фракція або клан"
            value={form.faction}
            onChange={(e) => setForm((f) => ({ ...f, faction: e.target.value }))}
            maxLength={120}
            placeholder="Фракція / клан"
            style={fieldInputStyle}
          />
          <select
            aria-label="Домашня локація"
            value={form.home_location || ''}
            onChange={(e) => setForm((f) => ({ ...f, home_location: e.target.value }))}
            style={fieldInputStyle}
          >
            <option value="">Без домашньої локації</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.editorBody}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Роль персонажа"
            value={form.role_note}
            onChange={(e) => setForm((f) => ({ ...f, role_note: e.target.value }))}
            multiline
            minRows={2}
            placeholder="Роль / спеціалізація (до 500 символів)…"
            editableStyle={roleTextStyle}
          />
          {roleLen > 350 && (
            <div
              style={{
                fontSize: 11,
                color: roleLen > ROLE_NOTE_MAX ? '#d32f2f' : 'var(--card-subtle)',
                textAlign: 'right',
              }}
            >
              {roleLen} / {ROLE_NOTE_MAX}
            </div>
          )}
        </div>

        <textarea
          aria-label="Біографія персонажа"
          value={form.bio}
          onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
          rows={3}
          placeholder="Детальна біографія, історія або нотатки про персонажа…"
          style={{ ...fieldInputStyle, resize: 'vertical' }}
        />

        <div className={styles.statusSeg} role="group" aria-label="Статус персонажа">
          {Object.entries(playerStatus).map(([value, [color, label]]) => (
            <button
              key={value}
              type="button"
              aria-pressed={form.status === value}
              className={`${styles.statusFilterChip} ${
                form.status === value ? styles.statusFilterChipActive : ''
              }`}
              onClick={() => setForm((f) => ({ ...f, status: value }))}
            >
              <span className={styles.statusDot} style={{ background: color }} />
              {label}
            </button>
          ))}
        </div>

        <div className={styles.editorFooter}>
          <span className={styles.editorHint}>Ctrl + Enter — зберегти</span>
          <span className={styles.editorActions}>
            <button type="button" className={styles.cancelBtn} onClick={onCancel}>
              Скасувати
            </button>
            <button type="submit" className={styles.saveBtn} disabled={!canSave}>
              {saving ? 'Збереження…' : isNew ? 'Створити' : 'Зберегти'}
            </button>
          </span>
        </div>
      </form>
    </div>
  )
}
