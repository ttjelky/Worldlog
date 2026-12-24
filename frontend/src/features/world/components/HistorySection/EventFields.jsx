import { parseMinecraftCoords } from '../../../../shared/utils/minecraft'
import { todayLocal } from '../../../../shared/utils/dates'
import { ChoiceChips } from '../shared/EditorForm'
import FieldsPanel from '../shared/FieldsPanel'
import { useFormState } from '../shared/useFormState'
import { locationDimensions } from '../shared/locationData'
import ui from '../shared/window.module.css'
import { eventCoords, eventPayload, eventTypes, typeColors } from './historyMeta'

// Фото міняють у меню «⋯», назву й опис — прямо в події
export default function EventFields({ initial, epochs, players, onPatch }) {
  const { form, setForm, set, clear } = useFormState(initial)
  const coords = eventCoords(form)
  const epoch = epochs.find((e) => String(e.id) === String(form.epoch))
  // Учасник міг зникнути з персонажів, але в події лишається
  const people = [
    ...new Set([...players.map((p) => p.nickname).filter(Boolean), ...form.participants]),
  ]

  const fields = [
    {
      id: 'event_type',
      label: 'Тип події',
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
      id: 'important',
      label: 'Важлива подія',
      toggle: { pressed: form.is_important, onChange: set('is_important') },
    },
    {
      id: 'coords',
      label: 'Координати',
      filled: ['coord_x', 'coord_y', 'coord_z'].some((k) => form[k] !== ''),
      clear: clear({ coord_x: '', coord_y: '', coord_z: '', dimension: 'overworld' }),
      reset: true,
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
      reset: true,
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
    <FieldsPanel
      fields={fields}
      payload={form.date && coords ? eventPayload(form) : null}
      onPatch={onPatch}
    />
  )
}
