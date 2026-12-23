import { useEffect, useRef, useState } from 'react'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import EditorForm, { ChoiceChips, RichField, TitleInput } from '../shared/EditorForm'
import ui from '../shared/window.module.css'
import { useFormState } from '../shared/useFormState'
import styles from './PlayersSection.module.css'
import { playerStatus, entityTypes, ROLE_NOTE_MAX, cleanName, mcAvatarUrl } from './playerMeta'
import PlayerAvatar from './PlayerAvatar'

export default function PlayerEditor({
  worldId,
  locations,
  accent,
  initial,
  saving,
  isNew,
  currentAvatarUrl,
  onSave,
  onCancel,
}) {
  const { notify } = useFeedback()
  const fileRef = useRef(null)
  const { form, setForm, set, clear } = useFormState(initial)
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

  const customAvatar = preview || (!form.clearAvatar && currentAvatarUrl) || null
  const roleLen = form.role_note.length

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

  const fields = [
    {
      id: 'role_note',
      label: 'Роль',
      filled: Boolean(form.role_note),
      clear: clear({ role_note: '' }),
      render: () => (
        <>
          <RichField
            worldId={worldId}
            label="Роль персонажа"
            value={form.role_note}
            onChange={set('role_note')}
            minRows={2}
            placeholder="Коваль, розвідниця, торговець…"
          />
          {roleLen > 350 && (
            <p className={roleLen > ROLE_NOTE_MAX ? ui.error : ui.hint}>
              {roleLen} з {ROLE_NOTE_MAX} символів
            </p>
          )}
        </>
      ),
    },
    {
      id: 'minecraft_username',
      label: 'Нік у Minecraft',
      filled: Boolean(form.minecraft_username),
      clear: clear({ minecraft_username: '' }),
      render: () => (
        <>
          <input
            type="text"
            className={ui.input}
            aria-label="Нік у Minecraft"
            value={form.minecraft_username}
            onChange={(e) => set('minecraft_username')(e.target.value)}
            maxLength={64}
          />
          <p className={ui.hint}>За ніком підтягнемо обличчя скіна, якщо немає свого фото.</p>
        </>
      ),
    },
    {
      id: 'avatar',
      label: 'Фото',
      filled: Boolean(customAvatar),
      clear: clear({ avatar: null, clearAvatar: true }),
      render: () => (
        <div className={styles.avatarBlock}>
          <PlayerAvatar
            src={customAvatar || mcAvatarUrl(form.minecraft_username)}
            name={form.nickname}
            size="lg"
          />
          <button type="button" className={ui.quiet} onClick={() => fileRef.current?.click()}>
            {customAvatar ? 'Замінити' : 'Вибрати фото'}
          </button>
          {customAvatar && (
            <button
              type="button"
              className={ui.quiet}
              onClick={() => setForm((f) => ({ ...f, avatar: null, clearAvatar: true }))}
            >
              Прибрати
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Обрати аватар"
            onChange={handleFileChange}
          />
        </div>
      ),
    },
    {
      id: 'status',
      label: 'Статус',
      filled: form.status !== 'alive',
      clear: clear({ status: 'alive' }),
      render: () => (
        <ChoiceChips
          label="Статус персонажа"
          value={form.status}
          onChange={set('status')}
          options={Object.entries(playerStatus).map(([v, [color, label]]) => [v, label, color])}
        />
      ),
    },
    {
      id: 'entity_type',
      label: 'Гравець чи NPC',
      filled: form.entity_type !== 'player',
      clear: clear({ entity_type: 'player' }),
      render: () => (
        <ChoiceChips
          label="Тип персонажа"
          value={form.entity_type}
          onChange={set('entity_type')}
          options={Object.entries(entityTypes)}
        />
      ),
    },
    {
      id: 'faction',
      label: 'Фракція',
      filled: Boolean(form.faction),
      clear: clear({ faction: '' }),
      render: () => (
        <input
          type="text"
          className={ui.input}
          aria-label="Фракція або клан"
          value={form.faction}
          onChange={(e) => set('faction')(e.target.value)}
          maxLength={120}
        />
      ),
    },
    {
      id: 'home_location',
      label: 'Домівка',
      filled: Boolean(form.home_location),
      clear: clear({ home_location: '' }),
      render: () => (
        <select
          className={ui.input}
          aria-label="Домашня локація"
          value={form.home_location}
          onChange={(e) => set('home_location')(e.target.value)}
        >
          <option value="">Без домівки</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name}
            </option>
          ))}
        </select>
      ),
    },
    {
      id: 'bio',
      label: 'Біографія',
      filled: Boolean(form.bio),
      clear: clear({ bio: '' }),
      render: () => (
        <RichField
          worldId={worldId}
          label="Біографія персонажа"
          value={form.bio}
          onChange={set('bio')}
          placeholder="Звідки прийшов, чим відомий…"
        />
      ),
    },
  ]

  return (
    <EditorForm
      accent={accent}
      heading={isNew ? 'Новий персонаж' : 'Редагування персонажа'}
      isNew={isNew}
      dirty={form !== initial && JSON.stringify(form) !== JSON.stringify(initial)}
      canSave={Boolean(cleanName(form.nickname)) && roleLen <= ROLE_NOTE_MAX}
      saving={saving}
      onSave={() => onSave(form)}
      onCancel={onCancel}
      title={
        <TitleInput
          label="Нікнейм персонажа"
          placeholder="Імʼя або нікнейм"
          maxLength={100}
          value={form.nickname}
          onChange={set('nickname')}
        />
      }
      fields={fields}
    />
  )
}
