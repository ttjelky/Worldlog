import { useState } from 'react'
import EditorForm, { TitleInput } from '../shared/EditorForm'
import { ItemWindow } from '../shared/ExpandableCard'
import ui from '../shared/window.module.css'
import { TITLE_MAX } from './historyMeta'

function EpochForm({ epoch, accent, saving, onSave, onCancel }) {
  const [name, setName] = useState(epoch?.name || '')
  const [description, setDescription] = useState(epoch?.description || '')
  return (
    <EditorForm
      accent={accent}
      heading={epoch ? 'Редагування розділу' : 'Новий розділ'}
      isNew={!epoch}
      dirty={name !== (epoch?.name || '') || description !== (epoch?.description || '')}
      canSave={Boolean(name.trim())}
      saving={saving}
      onSave={() => onSave({ name: name.trim(), description: description.trim() })}
      onCancel={onCancel}
      title={
        <TitleInput
          label="Назва розділу"
          placeholder="Назва розділу"
          maxLength={TITLE_MAX}
          value={name}
          onChange={setName}
        />
      }
      fields={[
        {
          id: 'description',
          label: 'Опис',
          filled: Boolean(description),
          clear: () => {
            setDescription('')
            return () => setDescription(description)
          },
          render: () => (
            <textarea
              className={ui.input}
              rows={3}
              aria-label="Опис розділу"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          ),
        },
      ]}
    />
  )
}

// epoch — розділ для редагування; без нього створюємо новий
export function EpochWindow({ epoch, accent, saving, onSave, onClose }) {
  return (
    <ItemWindow ariaLabel="Розділ історії" onClose={onClose}>
      {({ close }) => (
        <EpochForm
          epoch={epoch}
          accent={accent}
          saving={saving}
          onSave={(payload) => onSave(payload, close)}
          onCancel={close}
        />
      )}
    </ItemWindow>
  )
}

export function CloseEpochWindow({ epoch, accent, saving, onSave, onClose }) {
  const [name, setName] = useState('')
  return (
    <ItemWindow ariaLabel="Завершення розділу" onClose={onClose}>
      {({ close }) => (
        <EditorForm
          accent={accent}
          heading={`Розділ «${epoch.name}» завершиться сьогодні`}
          isNew={false}
          saveLabel={name.trim() ? 'Завершити й почати новий' : 'Завершити розділ'}
          dirty={Boolean(name)}
          canSave
          saving={saving}
          onSave={() => onSave(name.trim(), close)}
          onCancel={close}
          title={
            <TitleInput
              label="Назва наступного розділу"
              placeholder="Назва наступного, якщо він є"
              maxLength={TITLE_MAX}
              value={name}
              onChange={setName}
            />
          }
          fields={[]}
        />
      )}
    </ItemWindow>
  )
}
