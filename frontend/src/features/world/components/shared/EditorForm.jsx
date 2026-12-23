import { useEffect, useRef, useState } from 'react'
import { Add as AddIcon } from '../../../../shared/components/PixelIcon/icons'
import { useUnsavedGuard } from './expandableCardContext'
import LocationRichTextEditor from './LocationRichTextEditor'
import cardStyles from './section.module.css'
import styles from './window.module.css'

const FOCUSABLE = 'input:not([hidden]), select, textarea, [contenteditable="true"], button'

// Скільки кнопок «+ Поле» видно одразу; решта за «Ще N»
const OFFERED = 4

/**
 * Єдина форма створення й редагування. Обовʼязкова лише назва (title);
 * решта полів схована за кнопками «+ Поле» і відкрита, якщо вже заповнена.
 *
 * fields: [{ id, label, filled, render }], label може підказувати
 * значення за замовчуванням («Дата: сьогодні»), тоді heading — назва поля.
 * onAdd — що зробити, коли поле додали. Частіші поля мають іти першими.
 */
export default function EditorForm({
  accent,
  heading,
  title,
  fields,
  isNew,
  saveLabel = isNew ? 'Створити' : 'Зберегти',
  dirty,
  canSave,
  saving,
  onSave,
  onCancel,
  onPaste,
}) {
  const guard = useUnsavedGuard(dirty)
  const formRef = useRef(null)
  const focusFieldRef = useRef(null)
  const [opened, setOpened] = useState(
    () => new Set(fields.filter((f) => f.filled).map((f) => f.id)),
  )
  // Поле, яке заповнили не руками (вставка координат), теж показуємо
  const isShown = (f) => opened.has(f.id) || f.filled

  const ready = canSave && !saving
  const save = () => {
    if (ready) onSave()
  }

  useEffect(() => {
    if (!focusFieldRef.current) return
    formRef.current
      ?.querySelector(`[data-field="${focusFieldRef.current}"]`)
      ?.querySelector(FOCUSABLE)
      ?.focus()
    focusFieldRef.current = null
  }, [opened])

  const [showAll, setShowAll] = useState(false)
  const hidden = fields.filter((f) => !isShown(f))
  const offered = showAll || hidden.length <= OFFERED + 1 ? hidden : hidden.slice(0, OFFERED)

  return (
    <div className={`${cardStyles.card} ${styles.detail}`} style={{ '--accent': accent }}>
      <form
        ref={formRef}
        className={styles.form}
        onPaste={onPaste}
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            save()
          }
        }}
      >
        <div className={styles.formTitle}>
          <p className={styles.kicker}>{heading}</p>
          {title}
        </div>

        {fields.filter(isShown).map((f) => (
          <div key={f.id} className={styles.field} data-field={f.id}>
            <span className={styles.label}>{f.heading || f.label}</span>
            {f.render()}
          </div>
        ))}

        {hidden.length > 0 && (
          <div className={styles.chips} role="group" aria-label="Додати поле">
            {offered.map((f) => (
              <button
                key={f.id}
                type="button"
                className={styles.chip}
                onClick={() => {
                  focusFieldRef.current = f.id
                  f.onAdd?.()
                  setOpened((prev) => new Set(prev).add(f.id))
                }}
              >
                <AddIcon sx={{ fontSize: 14 }} />
                {f.label}
              </button>
            ))}
            {offered.length < hidden.length && (
              <button type="button" className={styles.chipMore} onClick={() => setShowAll(true)}>
                Ще {hidden.length - offered.length}
              </button>
            )}
          </div>
        )}

        <div className={styles.foot}>
          <span className={styles.footSpacer} />
          <button type="button" className={styles.quiet} onClick={() => guard(onCancel)}>
            Скасувати
          </button>
          <button type="submit" className={styles.primary} disabled={!ready} title="Ctrl + Enter">
            {saving ? 'Збереження…' : saveLabel}
          </button>
        </div>
      </form>
    </div>
  )
}

// Вибір одного з кількох варіантів. options: [[value, label, color?]]
export function ChoiceChips({ label, value, onChange, options }) {
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map(([optionValue, optionLabel, color]) => (
        <button
          key={optionValue}
          type="button"
          className={styles.chip}
          aria-pressed={value === optionValue}
          onClick={() => onChange(optionValue)}
        >
          {color && <span className={styles.dot} style={{ background: color }} />}
          {optionLabel}
        </button>
      ))}
    </div>
  )
}

const richTextStyle = { fontSize: '15px', lineHeight: 1.55, color: 'var(--card-ink)' }

// Багаторядковий текст, у якому назви локацій стають посиланнями
export function RichField({ worldId, label, value, onChange, minRows = 4, placeholder }) {
  return (
    <div className={styles.input}>
      <LocationRichTextEditor
        bare
        dark
        multiline
        worldId={worldId}
        label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        minRows={minRows}
        placeholder={placeholder}
        editableStyle={richTextStyle}
      />
    </div>
  )
}

export function TitleInput({ label, value, onChange, placeholder, maxLength = 200, ...rest }) {
  return (
    <input
      type="text"
      autoFocus
      className={styles.titleInput}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  )
}
