import { useEffect, useRef, useState } from 'react'
import AddPhotoIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import CloseIcon from '@mui/icons-material/Close'
import StarIcon from '@mui/icons-material/Star'
import StarBorderIcon from '@mui/icons-material/StarBorder'
import { parseMinecraftCoords } from '../../../../shared/utils/minecraft'
import { todayLocal } from '../../../../shared/utils/dates'
import EditorForm, { ChoiceChips, RichField, TitleInput } from '../shared/EditorForm'
import { useFormState } from '../shared/useFormState'
import { locationDimensions } from '../shared/locationData'
import ui from '../shared/window.module.css'
import { TITLE_MAX, eventCoords, eventTypes, typeColors } from './historyMeta'
import styles from './HistorySection.module.css'

export default function EventEditor({
  worldId,
  accent,
  initial,
  saving,
  isNew,
  imageUrl = null,
  epochs,
  players,
  onSave,
  onCancel,
}) {
  const { form, setForm, set, clear } = useFormState(initial)
  const [photo, setPhoto] = useState(null) // { file, url } — ще не завантажене
  const [removePhoto, setRemovePhoto] = useState(false)
  const photoRef = useRef(null)

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url)
    },
    [photo],
  )

  const pickPhoto = (file) => {
    if (!file) return
    setPhoto({ file, url: URL.createObjectURL(file) })
    setRemovePhoto(false)
  }

  const clearPhoto = () => {
    const file = photo?.file
    const wasRemoved = removePhoto
    setPhoto(null)
    setRemovePhoto(Boolean(imageUrl))
    return () => {
      if (file) pickPhoto(file)
      else setRemovePhoto(wasRemoved)
    }
  }

  const title = form.title.trim()
  const coords = eventCoords(form)
  const shownPhoto = photo?.url || (removePhoto ? null : imageUrl)
  const epoch = epochs.find((e) => String(e.id) === String(form.epoch))
  // Учасник міг зникнути з персонажів, але в події лишається
  const people = [
    ...new Set([...players.map((p) => p.nickname).filter(Boolean), ...form.participants]),
  ]

  const save = () => {
    const [x, y, z] = coords
    const payload = {
      title,
      description: form.description,
      date: form.date,
      event_type: form.event_type,
      is_important: form.is_important,
      epoch: form.epoch || null,
      game_day: form.game_day === '' ? null : Number(form.game_day),
      participants: form.participants.join(', '),
      coord_x: x,
      coord_y: y,
      coord_z: z,
      dimension: form.dimension,
    }
    if (removePhoto && !photo) payload.image = null
    onSave(payload, photo?.file || null)
  }

  const fields = [
    {
      id: 'event_type',
      label: 'Тип події',
      filled: form.event_type !== 'other',
      clear: clear({ event_type: 'other' }),
      render: () => (
        <ChoiceChips
          label="Тип події"
          value={form.event_type}
          onChange={set('event_type')}
          options={eventTypes.map(([v, label]) => [v, label, typeColors[v]])}
        />
      ),
    },
    {
      id: 'date',
      label: form.date === todayLocal() ? 'Дата: сьогодні' : 'Дата',
      heading: 'Дата',
      filled: form.date !== todayLocal(),
      clear: clear({ date: todayLocal() }),
      render: () => (
        <input
          type="date"
          className={ui.input}
          aria-label="Дата події"
          required
          value={form.date}
          onChange={(e) => set('date')(e.target.value)}
        />
      ),
    },
    {
      id: 'description',
      label: 'Опис',
      filled: Boolean(form.description),
      clear: clear({ description: '' }),
      render: () => (
        <RichField
          worldId={worldId}
          label="Опис події"
          value={form.description}
          onChange={set('description')}
          placeholder="Як усе було…"
        />
      ),
    },
    {
      id: 'photo',
      label: 'Фото',
      filled: Boolean(shownPhoto),
      clear: clearPhoto,
      render: () => (
        <div className={styles.photoField}>
          {shownPhoto && (
            <div className={styles.preview}>
              <img src={shownPhoto} alt={photo ? 'Нове фото' : 'Поточне фото'} />
              <button
                type="button"
                aria-label="Прибрати фото"
                onClick={() => {
                  if (photo) setPhoto(null)
                  else setRemovePhoto(true)
                }}
              >
                <CloseIcon sx={{ fontSize: 16 }} />
              </button>
            </div>
          )}
          <button type="button" className={ui.quiet} onClick={() => photoRef.current?.click()}>
            <AddPhotoIcon fontSize="small" />
            {shownPhoto ? 'Замінити' : 'Вибрати фото'}
          </button>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Обрати фото"
            onChange={(e) => {
              pickPhoto(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      ),
    },
    {
      id: 'important',
      label: 'Важлива подія',
      heading: 'Важливість',
      filled: form.is_important,
      onAdd: () => set('is_important')(true),
      clear: clear({ is_important: false }),
      render: () => (
        <div className={ui.chips}>
          <button
            type="button"
            className={ui.chip}
            aria-pressed={form.is_important}
            onClick={() => set('is_important')(!form.is_important)}
          >
            {form.is_important ? (
              <StarIcon sx={{ fontSize: 15 }} />
            ) : (
              <StarBorderIcon sx={{ fontSize: 15 }} />
            )}
            Важлива подія
          </button>
        </div>
      ),
    },
    {
      id: 'coords',
      label: 'Координати',
      filled: ['coord_x', 'coord_y', 'coord_z'].some((k) => form[k] !== ''),
      clear: clear({ coord_x: '', coord_y: '', coord_z: '', dimension: 'overworld' }),
      render: () => (
        <>
          <div className={ui.coords}>
            {['x', 'y', 'z'].map((c) => (
              <label key={c}>
                <span>{c.toUpperCase()}</span>
                <input
                  type="number"
                  step="1"
                  className={ui.input}
                  aria-label={`Координата ${c.toUpperCase()}`}
                  value={form[`coord_${c}`]}
                  onChange={(e) => set(`coord_${c}`)(e.target.value)}
                  onPaste={(e) => {
                    const parsed = parseMinecraftCoords(e.clipboardData?.getData('text'))
                    if (!parsed) return
                    e.preventDefault()
                    setForm((f) => ({
                      ...f,
                      coord_x: parsed.x,
                      coord_y: parsed.y,
                      coord_z: parsed.z,
                      dimension: parsed.dimension || f.dimension,
                    }))
                  }}
                />
              </label>
            ))}
          </div>
          <ChoiceChips
            label="Вимір"
            value={form.dimension}
            onChange={set('dimension')}
            options={locationDimensions}
          />
          {!coords && (
            <p className={ui.error} role="alert">
              Заповни всі три координати цілими числами або очисти їх.
            </p>
          )}
        </>
      ),
    },
    {
      id: 'game_day',
      label: 'Ігровий день',
      filled: form.game_day !== '',
      clear: clear({ game_day: '' }),
      render: () => (
        <input
          type="number"
          min="0"
          step="1"
          className={ui.input}
          aria-label="Ігровий день"
          value={form.game_day}
          onChange={(e) => set('game_day')(e.target.value)}
        />
      ),
    },
    ...(epochs.length > 0
      ? [
          {
            id: 'epoch',
            label: epoch ? `Розділ: ${epoch.name}` : 'Розділ',
            heading: 'Розділ',
            filled: !isNew && Boolean(form.epoch),
            clear: clear({ epoch: isNew ? initial.epoch : '' }),
            render: () => (
              <select
                className={ui.input}
                aria-label="Розділ"
                value={form.epoch}
                onChange={(e) => set('epoch')(e.target.value)}
              >
                <option value="">Поза розділами</option>
                {epochs.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            ),
          },
        ]
      : []),
    ...(people.length > 0
      ? [
          {
            id: 'participants',
            label: 'Учасники',
            filled: form.participants.length > 0,
            clear: clear({ participants: [] }),
            render: () => (
              <div className={ui.chips} role="group" aria-label="Учасники">
                {people.map((name) => {
                  const picked = form.participants.includes(name)
                  return (
                    <button
                      key={name}
                      type="button"
                      className={ui.chip}
                      aria-pressed={picked}
                      onClick={() =>
                        set('participants')(
                          picked
                            ? form.participants.filter((p) => p !== name)
                            : [...form.participants, name],
                        )
                      }
                    >
                      {name}
                    </button>
                  )
                })}
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <EditorForm
      accent={accent}
      heading={isNew ? 'Нова подія' : 'Редагування події'}
      isNew={isNew}
      dirty={JSON.stringify(form) !== JSON.stringify(initial) || Boolean(photo) || removePhoto}
      canSave={Boolean(title && form.date && coords)}
      saving={saving}
      onSave={save}
      onCancel={onCancel}
      onPaste={(e) => {
        const image = Array.from(e.clipboardData?.items || []).find(
          (item) => item.kind === 'file' && item.type.startsWith('image/'),
        )
        if (!image) return
        e.preventDefault()
        pickPhoto(image.getAsFile())
      }}
      title={
        <TitleInput
          label="Заголовок події"
          placeholder="Що сталося?"
          maxLength={TITLE_MAX}
          value={form.title}
          onChange={set('title')}
        />
      }
      fields={fields}
    />
  )
}
