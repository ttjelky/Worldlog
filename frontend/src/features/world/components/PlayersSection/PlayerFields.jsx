import { ChoiceChips } from '../shared/EditorForm'
import FieldsPanel from '../shared/FieldsPanel'
import ui from '../shared/window.module.css'
import { useFormState } from '../shared/useFormState'
import { playerStatus, entityTypes } from './playerMeta'

// Фото міняють кліком по ньому, імʼя, роль і біографію — прямо в записі
export default function PlayerFields({ locations, initial, onPatch }) {
  const { form, set } = useFormState(initial)

  const fields = [
    {
      id: 'minecraft_username',
      label: 'Нік у Minecraft',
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
      id: 'status',
      label: 'Статус',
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
  ]

  return (
    <FieldsPanel
      fields={fields}
      payload={{
        minecraft_username: form.minecraft_username.trim(),
        status: form.status,
        entity_type: form.entity_type,
        faction: form.faction.trim(),
        home_location: Number(form.home_location) || null,
      }}
      onPatch={onPatch}
    />
  )
}
