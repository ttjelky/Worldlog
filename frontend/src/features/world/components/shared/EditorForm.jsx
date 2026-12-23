import { useEffect, useRef, useState } from 'react'
import { Collapse } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import { useUnsavedGuard } from './expandableCardContext'
import LocationRichTextEditor from './LocationRichTextEditor'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import cardStyles from './section.module.css'
import styles from './window.module.css'

const FOCUSABLE = 'input:not([hidden]), select, textarea, [contenteditable="true"], button'

// Скільки кнопок «+ Поле» видно одразу; решта за «Ще N»
const OFFERED = 4

/**
 * Єдина форма створення й редагування. Обовʼязкова лише назва (title);
 * решта полів схована за кнопками «+ Поле» і відкрита, якщо вже заповнена.
 *
 * fields: [{ id, label, filled, clear, render }], label може підказувати
 * значення за замовчуванням («Дата: сьогодні»), тоді heading — назва поля.
 * open  — показати порожнє поле одразу.
 * clear — повертає поле до порожнього, тоді біля назви є кнопка «Прибрати».
 *         Може віддати функцію, що відновить значення, якщо поле додадуть знову.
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
    () => new Set(fields.filter((f) => f.filled || f.open).map((f) => f.id)),
  )
  // Поле, яке заповнили не руками (вставка координат), теж показуємо
  const isShown = (f) => opened.has(f.id) || f.filled

  const ready = canSave && !saving
  const save = () => {
    if (ready) onSave()
  }

  useEffect(() => {
    if (!focusFieldRef.current) return
    const field = formRef.current?.querySelector(`[data-field="${focusFieldRef.current}"]`)
    // Перша кнопка поля прибирає його, тож шукаємо далі
    const target = [...(field?.querySelectorAll(FOCUSABLE) ?? [])].find(
      (el) => !el.hasAttribute('data-field-remove'),
    )
    target?.focus({ preventScroll: true })
    focusFieldRef.current = null
  }, [opened])

  const [showAll, setShowAll] = useState(false)
  const hidden = fields.filter((f) => !isShown(f))
  const chipsRef = useRef(null)
  useListMotion(chipsRef)
  const removedRef = useRef(new Map())

  const addField = (f) => {
    focusFieldRef.current = f.id
    const restore = removedRef.current.get(f.id)
    removedRef.current.delete(f.id)
    if (restore) restore()
    else f.onAdd?.()
    setOpened((prev) => new Set(prev).add(f.id))
  }

  const removeField = (f) => {
    removedRef.current.set(f.id, f.clear())
    setOpened((prev) => {
      const next = new Set(prev)
      next.delete(f.id)
      return next
    })
    // Кнопка зникає разом із полем, тож фокус переходить на назву
    formRef.current?.querySelector(FOCUSABLE)?.focus({ preventScroll: true })
  }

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

        <div className={styles.fields}>
          {fields.map((f) => (
            <Collapse
              key={f.id}
              in={isShown(f)}
              className={styles.collapse}
              mountOnEnter
              unmountOnExit
              onEntered={(node) => node.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })}
            >
              <div className={styles.field} data-field={f.id}>
                <div className={styles.fieldHead}>
                  <span className={styles.label}>{f.heading || f.label}</span>
                  {f.clear && (
                    <button
                      type="button"
                      data-field-remove=""
                      className={styles.fieldRemove}
                      aria-label={`Прибрати поле «${f.heading || f.label}»`}
                      title="Прибрати поле"
                      onClick={() => removeField(f)}
                    >
                      <CloseIcon sx={{ fontSize: 16 }} />
                    </button>
                  )}
                </div>
                {f.render()}
              </div>
            </Collapse>
          ))}
        </div>

        <Collapse in={hidden.length > 0} className={styles.collapse}>
          <div ref={chipsRef} className={styles.chips} role="group" aria-label="Додати поле">
            {offered.map((f) => (
              <button
                key={f.id}
                data-motion-id={f.id}
                type="button"
                className={styles.chip}
                onClick={() => addField(f)}
              >
                <AddIcon sx={{ fontSize: 14 }} />
                {f.label}
              </button>
            ))}
            {offered.length < hidden.length && (
              <button
                data-motion-id="more"
                type="button"
                className={styles.chipMore}
                onClick={() => setShowAll(true)}
              >
                Ще {hidden.length - offered.length}
              </button>
            )}
          </div>
        </Collapse>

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
