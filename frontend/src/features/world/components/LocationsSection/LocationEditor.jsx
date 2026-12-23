import { useMemo, useRef } from 'react'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import {
  parseMinecraftCoords,
  toNetherCoords,
  toOverworldCoords,
} from '../../../../shared/utils/minecraft'
import { locationCategories, locationDimensions } from '../shared/locationData'
import EditorForm, { ChoiceChips, RichField, TitleInput } from '../shared/EditorForm'
import { useFormState } from '../shared/useFormState'
import ui from '../shared/window.module.css'
import LocationPhotosField from './LocationPhotosField'
import {
  COORD_KEYS,
  MAX_COORD,
  MAX_NAME_LENGTH,
  cleanLocationName,
  empty,
  isFormEqual,
  validateCoordValue,
} from './locationMeta'
import { usePendingPhotos } from './usePendingPhotos'

function heightWarning(y, dim) {
  if (dim === 'overworld') {
    return y < -64 || y > 320 ? 'У Звичайному світі висота зазвичай від -64 до 320' : null
  }
  return y < 0 || y > 256 ? 'У цьому вимірі висота зазвичай від 0 до 256' : null
}

export default function LocationEditor({
  worldId,
  locations,
  accent,
  initial,
  saving,
  isNew,
  editingId = null,
  existingPhotos = [],
  onDeleteExistingPhoto,
  onSave,
  onCancel,
}) {
  const { notify } = useFeedback()
  const { form, setForm, set, clear } = useFormState(initial)
  const { pendingPhotos, addPendingPhotos, removePendingPhoto, clearPendingPhotos } =
    usePendingPhotos()
  const coordRefs = useRef({})
  const addPhotos = (files) => addPendingPhotos(files, existingPhotos.length)

  const name = cleanLocationName(form.name)
  const isDuplicate = useMemo(() => {
    const lower = name.toLowerCase()
    return (
      Boolean(name) &&
      locations.some((l) => l.id !== editingId && cleanLocationName(l.name).toLowerCase() === lower)
    )
  }, [locations, name, editingId])

  const checks = Object.fromEntries(COORD_KEYS.map((c) => [c, validateCoordValue(form[c])]))
  const badCoord = COORD_KEYS.find((c) => !checks[c].valid)
  const dim = form.dimension
  const warning = badCoord ? null : heightWarning(checks.y.num, dim)
  const portal =
    badCoord || dim === 'end'
      ? null
      : (dim === 'nether' ? toOverworldCoords : toNetherCoords)(
          checks.x.num,
          checks.y.num,
          checks.z.num,
        )

  const handleCoordPaste = (e) => {
    const parsed = parseMinecraftCoords(e.clipboardData?.getData('text'))
    if (!parsed) return
    e.preventDefault()
    setForm((f) => ({ ...f, ...parsed }))
    notify('Координати розпізнано й заповнено')
  }

  const handleFormPaste = (e) => {
    const files = Array.from(e.clipboardData?.items || [])
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter(Boolean)
    if (!files.length) return
    e.preventDefault()
    addPhotos(files)
  }

  const fields = [
    {
      id: 'coords',
      label: 'Координати',
      filled: COORD_KEYS.some((c) => String(form[c]) !== String(empty[c])),
      clear: clear({ x: empty.x, y: empty.y, z: empty.z }),
      render: () => (
        <>
          <div className={ui.coords}>
            {COORD_KEYS.map((c, i) => (
              <label key={c}>
                <span>{c.toUpperCase()}</span>
                <input
                  ref={(el) => {
                    coordRefs.current[c] = el
                  }}
                  type="number"
                  min={-MAX_COORD}
                  max={MAX_COORD}
                  step="1"
                  className={ui.input}
                  value={form[c]}
                  onChange={(e) => set(c)(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return
                    e.preventDefault()
                    coordRefs.current[COORD_KEYS[i + 1]]?.focus()
                  }}
                  onPaste={handleCoordPaste}
                  aria-label={`Координата ${c.toUpperCase()}`}
                  aria-invalid={!checks[c].valid || undefined}
                />
              </label>
            ))}
          </div>
          {badCoord ? (
            <p className={ui.error} role="alert">
              {badCoord.toUpperCase()}: {checks[badCoord].error}
            </p>
          ) : (
            <p className={ui.hint}>
              {warning || 'Натисни F3+C у грі та встав сюди: координати й вимір заповняться самі.'}
            </p>
          )}
          {portal && (
            <p className={ui.hint}>
              {dim === 'nether' ? 'Портал у Звичайному світі: ' : 'Портал у Незері: '}
              <strong>{`${portal.x} / ${portal.y} / ${portal.z}`}</strong>
            </p>
          )}
        </>
      ),
    },
    {
      id: 'photos',
      label: 'Фото',
      filled: existingPhotos.length + pendingPhotos.length > 0,
      // Збережені фото видаляє лише хрестик на самому фото
      clear: existingPhotos.length > 0 ? undefined : clearPendingPhotos,
      render: () => (
        <LocationPhotosField
          existing={existingPhotos}
          pending={pendingPhotos}
          onAdd={addPhotos}
          onRemove={removePendingPhoto}
          onDelete={onDeleteExistingPhoto}
        />
      ),
    },
    {
      id: 'category',
      label: 'Категорія',
      filled: form.category !== empty.category,
      clear: clear({ category: empty.category }),
      render: () => (
        <ChoiceChips
          label="Категорія"
          value={form.category}
          onChange={set('category')}
          options={locationCategories}
        />
      ),
    },
    {
      id: 'dimension',
      label: 'Вимір',
      filled: dim !== empty.dimension,
      clear: clear({ dimension: empty.dimension }),
      render: () => (
        <ChoiceChips
          label="Вимір"
          value={dim}
          onChange={set('dimension')}
          options={locationDimensions}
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
          label="Опис локації"
          value={form.description}
          onChange={set('description')}
          placeholder="Що тут є і як сюди дістатися…"
        />
      ),
    },
  ]

  return (
    <EditorForm
      accent={accent}
      heading={isNew ? 'Нова локація' : 'Редагування локації'}
      isNew={isNew}
      dirty={!isFormEqual(form, initial) || pendingPhotos.length > 0}
      canSave={Boolean(name) && !badCoord}
      saving={saving}
      onSave={() =>
        onSave(
          {
            name,
            description: form.description,
            category: form.category,
            dimension: dim,
            x: checks.x.num,
            y: checks.y.num,
            z: checks.z.num,
          },
          pendingPhotos.map((p) => p.file),
        )
      }
      onCancel={onCancel}
      onPaste={handleFormPaste}
      title={
        <>
          <TitleInput
            label="Назва локації"
            placeholder="Назва локації"
            maxLength={MAX_NAME_LENGTH}
            value={form.name}
            onChange={set('name')}
          />
          {isDuplicate && <p className={ui.hint}>Локація з такою назвою вже є в цьому світі.</p>}
        </>
      }
      fields={fields}
    />
  )
}
