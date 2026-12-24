import { useRef, useState } from 'react'
import { CircularProgress, Dialog, DialogContent, TextField } from '@mui/material'
import CameraAltOutlinedIcon from '@mui/icons-material/CameraAltOutlined'
import CloseIcon from '@mui/icons-material/Close'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import LinkIcon from '@mui/icons-material/LinkOutlined'
import { formatLocalDate } from '../../../shared/utils/dates'
import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import { useFeedback } from '../../../shared/feedback/feedbackContext'
import { controls } from '../../../shared/ui'
import FriendActionButton from './FriendActionButton'
import styles from './ProfileHeader.module.css'

const LONG_NAME = 20
// Поки гравець не додав свою обкладинку
const DEFAULT_COVER = '/world-covers/rainy-towers.jpg'

function linkifyBio(text) {
  return String(text || '')
    .split(/(https?:\/\/[^\s)]+)/g)
    .map((part, i) =>
      /^https?:\/\//.test(part) ? (
        <a key={i} href={part} target="_blank" rel="noreferrer">
          {part}
        </a>
      ) : (
        part
      ),
    )
}

function CoverControls({ hasCover, onSelect, onRemove }) {
  const inputRef = useRef(null)
  return (
    <div className={styles.coverControls}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={onSelect}
        aria-label="Файл обкладинки"
      />
      <button type="button" onClick={() => inputRef.current?.click()}>
        <CameraAltOutlinedIcon fontSize="small" />
        {hasCover ? 'Змінити обкладинку' : 'Додати обкладинку'}
      </button>
      {hasCover && (
        <button type="button" onClick={onRemove}>
          Прибрати
        </button>
      )}
    </div>
  )
}

function AvatarEditor({ profile, preview, removed, hasAvatar, onSelect, onRemove }) {
  const inputRef = useRef(null)
  return (
    <div className={styles.avatarEditor}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={onSelect}
        aria-label="Файл аватара"
      />
      <button
        type="button"
        className={styles.avatarButton}
        onClick={() => inputRef.current?.click()}
        aria-label="Змінити аватар"
      >
        <UserAvatar
          user={removed ? { ...profile, avatar_url: null } : profile}
          src={preview || undefined}
          size="xl"
          className={styles.avatar}
        />
        <span className={styles.avatarOverlay}>
          <CameraAltOutlinedIcon />
        </span>
      </button>
      {hasAvatar && (
        <button
          type="button"
          className={styles.avatarRemove}
          onClick={onRemove}
          aria-label={preview ? 'Скасувати вибір аватара' : 'Видалити аватар'}
        >
          <CloseIcon fontSize="small" />
        </button>
      )}
    </div>
  )
}

const FIELDS = [
  { key: 'username', label: 'Нікнейм' },
  { key: 'display_name', label: "Відображуване ім'я", placeholder: 'Як тебе називати?' },
  { key: 'bio', label: 'Про себе', placeholder: 'Кілька слів про себе', multiline: true },
]

export default function ProfileHeader({
  profile,
  isOwnProfile,
  friendship,
  actions,
  isEditing,
  editForm,
  onEditChange,
  onSave,
  onCancel,
  savePending,
  canSave,
  avatarPreview,
  avatarRemoved,
  onAvatarSelect,
  onAvatarRemove,
  coverPreview,
  coverRemoved,
  onCoverSelect,
  onCoverRemove,
}) {
  const { notify } = useFeedback()
  const [lightbox, setLightbox] = useState(false)

  const displayName = profile.display_name || profile.username
  const avatarSrc = avatarPreview || (!avatarRemoved && profile.avatar_url) || null
  const coverSrc = coverPreview || (!coverRemoved && profile.cover_url) || null
  const joined =
    profile.date_joined &&
    `У WorldLog з ${formatLocalDate(profile.date_joined, { day: 'numeric', month: 'long', year: 'numeric' })}`

  const shareProfile = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/app/profile/${profile.username}`,
      )
      notify('Посилання на профіль скопійовано')
    } catch {
      notify('Не вдалося скопіювати посилання')
    }
  }

  return (
    <header>
      <div className={styles.cover}>
        <img src={coverSrc || DEFAULT_COVER} alt="" />
        {isEditing && (
          <CoverControls
            hasCover={Boolean(coverSrc)}
            onSelect={onCoverSelect}
            onRemove={onCoverRemove}
          />
        )}
      </div>

      <div className={styles.body}>
        {isEditing ? (
          <AvatarEditor
            profile={profile}
            preview={avatarPreview}
            removed={avatarRemoved}
            hasAvatar={Boolean(avatarSrc)}
            onSelect={onAvatarSelect}
            onRemove={onAvatarRemove}
          />
        ) : avatarSrc ? (
          <button
            type="button"
            className={styles.avatarButton}
            onClick={() => setLightbox(true)}
            aria-label="Переглянути аватар"
          >
            <UserAvatar user={profile} size="xl" className={styles.avatar} />
          </button>
        ) : (
          <UserAvatar user={profile} size="xl" className={styles.avatar} />
        )}

        {isEditing ? (
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault()
              if (canSave && !savePending) onSave()
            }}
          >
            {(editForm.errors?.cover || editForm.errors?.avatar) && (
              <p className={styles.error} role="alert">
                {editForm.errors.cover || editForm.errors.avatar}
              </p>
            )}
            {FIELDS.map(({ key, multiline, ...field }) => (
              <TextField
                key={key}
                id={`profile-${key}`}
                {...field}
                fullWidth
                multiline={multiline}
                minRows={multiline ? 2 : undefined}
                maxRows={multiline ? 6 : undefined}
                value={editForm[key]}
                onChange={(e) => onEditChange(key, e.target.value)}
                error={Boolean(editForm.errors?.[key])}
                helperText={editForm.errors?.[key]}
              />
            ))}
            <div className={styles.formActions}>
              <button
                type="submit"
                className={controls.primary}
                disabled={savePending || !canSave}
                title={canSave ? undefined : 'Немає змін для збереження'}
              >
                {savePending && <CircularProgress size={16} color="inherit" />}
                Зберегти
              </button>
              <button
                type="button"
                className={controls.quiet}
                onClick={onCancel}
                disabled={savePending}
              >
                Скасувати
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className={styles.info}>
              <h1
                className={`${styles.name} ${displayName.length > LONG_NAME ? styles.longName : ''}`}
              >
                {displayName}
              </h1>
              <p className={styles.facts}>
                {[displayName !== profile.username && `@${profile.username}`, joined]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {profile.bio && <p className={styles.bio}>{linkifyBio(profile.bio)}</p>}
            </div>
            <div className={styles.actions}>
              {isOwnProfile ? (
                <button type="button" className={controls.primary} onClick={actions?.onEdit}>
                  <EditOutlinedIcon fontSize="small" />
                  Редагувати
                </button>
              ) : (
                <FriendActionButton friendship={friendship} actions={actions} />
              )}
              <button
                type="button"
                className={controls.icon}
                onClick={shareProfile}
                aria-label="Скопіювати посилання на профіль"
                title="Скопіювати посилання"
              >
                <LinkIcon />
              </button>
            </div>
          </>
        )}
      </div>

      <Dialog open={lightbox} onClose={() => setLightbox(false)} maxWidth="sm">
        <DialogContent className={styles.lightbox}>
          <img src={avatarSrc} alt={`Аватар ${profile.username}`} />
        </DialogContent>
      </Dialog>
    </header>
  )
}
