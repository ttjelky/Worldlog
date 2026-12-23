import { STOCK_WORLD_COVER_ITEMS } from '../../../shared/stockImages'
import { useFeedback } from '../../../shared/feedback/feedbackContext'
import EditorForm, { ChoiceChips, TitleInput } from '../../world/components/shared/EditorForm'
import { useFormState } from '../../world/components/shared/useFormState'
import { ItemWindow } from '../../world/components/shared/ExpandableCard'
import ui from '../../world/components/shared/window.module.css'
import styles from './WorldForm.module.css'
import { emptyWorld, isWorldFormDirty, toWorldFormData } from './worldFormState'

// Новий світ: потрібна лише назва, решту можна додати тут або згодом у налаштуваннях
export default function WorldForm({ onClose, onSubmit, submitting = false, accent = '#3f6a58' }) {
  const { form, setForm, clear } = useFormState(emptyWorld)
  const { notify } = useFeedback()
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  const pickFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення (JPG, PNG, WEBP, GIF)')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    set({ cover_image: file, stock_cover: '' })
  }

  const textField = (id, label, props = {}) => ({
    id,
    label,
    filled: Boolean(form[id]),
    clear: clear({ [id]: '' }),
    render: () => (
      <input
        className={ui.input}
        aria-label={label}
        value={form[id]}
        onChange={(e) => set({ [id]: e.target.value })}
        {...props}
      />
    ),
  })

  const fields = [
    {
      id: 'description',
      label: 'Опис',
      filled: Boolean(form.description),
      clear: clear({ description: '' }),
      render: () => (
        <textarea
          className={ui.input}
          rows={3}
          aria-label="Опис"
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      ),
    },
    {
      id: 'cover',
      label: 'Обкладинка',
      filled: Boolean(form.stock_cover || form.cover_image),
      clear: clear({ stock_cover: '', cover_image: null }),
      render: () => (
        <>
          <div className={styles.covers} role="group" aria-label="Готові обкладинки">
            {STOCK_WORLD_COVER_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={styles.cover}
                aria-pressed={form.stock_cover === item.id}
                aria-label={item.label}
                title={item.label}
                onClick={() =>
                  set({
                    stock_cover: form.stock_cover === item.id ? '' : item.id,
                    cover_image: null,
                  })
                }
              >
                <img src={item.url} alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
          <label className={`${ui.quiet} ${styles.upload}`}>
            <input type="file" accept="image/*" onChange={pickFile} />
            <span>{form.cover_image ? form.cover_image.name : 'Своє зображення'}</span>
          </label>
        </>
      ),
    },
    {
      id: 'is_public',
      label: 'Хто бачить',
      filled: form.is_public,
      clear: clear({ is_public: false }),
      render: () => (
        <ChoiceChips
          label="Хто бачить світ"
          value={form.is_public}
          onChange={(is_public) => set({ is_public })}
          options={[
            [false, 'Лише команда'],
            [true, 'Усі, без змін'],
          ]}
        />
      ),
    },
    textField('game_version', 'Версія гри', { placeholder: 'напр. 1.21.4' }),
    textField('server_address', 'Адреса сервера', { placeholder: 'play.example.com' }),
    textField('seed', 'Сід'),
    textField('start_date', 'Дата початку', { type: 'date' }),
  ]

  return (
    <ItemWindow ariaLabel="Новий світ" accent={accent} onClose={onClose}>
      {({ close }) => (
        <EditorForm
          accent={accent}
          heading="Новий світ"
          isNew
          title={
            <TitleInput
              label="Назва світу"
              placeholder="Як назвемо світ?"
              value={form.name}
              onChange={(name) => set({ name })}
            />
          }
          fields={fields}
          dirty={isWorldFormDirty(form)}
          canSave={form.name.trim() !== ''}
          saving={submitting}
          onSave={() => onSubmit(toWorldFormData(form))}
          onCancel={close}
        />
      )}
    </ItemWindow>
  )
}
