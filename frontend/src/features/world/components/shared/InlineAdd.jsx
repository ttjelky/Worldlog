import { useEffect, useRef, useState } from 'react'
import AddIcon from '@mui/icons-material/Add'
import EditNoteIcon from '@mui/icons-material/EditNoteOutlined'
import { useExpandableCard } from './expandableCardContext'
import { useCardHeightLock } from './useCardHeightLock'
import styles from './inlineAdd.module.css'

const noOptions = {}

/**
 * Перший рядок списку, у який одразу пишуть назву нового запису.
 * Enter або клік поза рядком додає, Esc скасовує.
 *
 * - label      — «Нова нотатка»: підказка й назва поля
 * - lead       — що стоїть ліворуч, як у рядків списку; функція отримує values
 * - defaults   — початкові значення додаткових полів
 * - options    — ({ values, set }) => кнопки вибору цих полів
 * - onAdd      — (values, onDone): зберегти; onDone(id) викликати після успіху
 * - onOpen     — (id): «Докладніше» створює запис і відкриває його, щоб писати далі
 * - focusKey   — нове значення ставить курсор у рядок
 * - lockHeight — чи тримати висоту картки, поки рядок розкрито
 */
export default function InlineAdd({
  label,
  lead = <AddIcon fontSize="small" className={styles.leadIcon} />,
  defaults = noOptions,
  options,
  saving,
  maxLength = 200,
  className = '',
  lockHeight = true,
  onAdd,
  onOpen,
  focusKey = null,
  onFocus,
  onExpandedChange,
}) {
  const { guard } = useExpandableCard()
  const [title, setTitle] = useState('')
  // Лише змінене вручну: решта береться з defaults, навіть якщо вони оновились
  const [changes, setChanges] = useState(noOptions)
  const [focused, setFocused] = useState(false)
  const formRef = useRef(null)
  const inputRef = useRef(null)
  const optionsRef = useRef(null)
  // Останній клік усередині рядка. Меню живуть у порталах, але події React
  // спливають звідти до форми, тож вибір у меню теж вважається своїм
  const ownPointer = useRef(null)
  const openingDetails = useRef(false)

  const cleanTitle = title.replace(/\s+/g, ' ').trim()
  const values = { ...defaults, ...changes, title: cleanTitle }
  const expanded = focused || Boolean(cleanTitle) || Object.keys(changes).length > 0
  const lock = useCardHeightLock({ formRef, optionsRef, expanded, enabled: lockHeight })

  const set = (field) => (value) =>
    setChanges(({ [field]: _old, ...rest }) =>
      value === (defaults[field] ?? '') ? rest : { ...rest, [field]: value },
    )
  const reset = () => {
    setTitle('')
    setChanges(noOptions)
  }

  const add = (keepFocus) => {
    if (!cleanTitle || saving) return
    onAdd(values, () => {
      reset()
      if (keepFocus) inputRef.current?.focus()
    })
  }

  const showDetails = () => {
    openingDetails.current = true
    guard(() =>
      onAdd(values, (id) => {
        reset()
        setFocused(false)
        onOpen(id)
      }),
    )
  }

  useEffect(() => {
    onExpandedChange?.(expanded)
  }, [expanded, onExpandedChange])

  useEffect(() => {
    if (!focusKey) return undefined
    // Меню, з якого сюди перейшли, спершу повертає фокус своїй кнопці
    const timer = setTimeout(() => inputRef.current?.focus(), 60)
    return () => clearTimeout(timer)
  }, [focusKey])

  // Слухач один на весь час розкриття, а дія завжди з останнього рендеру
  const leave = useRef(null)
  useEffect(() => {
    leave.current = () => {
      setFocused(false)
      if (!openingDetails.current) add(false)
    }
  })
  useEffect(() => {
    if (!expanded) return undefined
    const onPointerDown = (e) => {
      if (ownPointer.current !== e) leave.current()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [expanded])

  return (
    <form
      ref={formRef}
      className={`${styles.form} ${expanded ? styles.formActive : ''} ${className}`}
      onSubmit={(e) => {
        e.preventDefault()
        add(true)
      }}
      onPointerDownCapture={(e) => {
        ownPointer.current = e.nativeEvent
      }}
      onFocus={() => {
        openingDetails.current = false
        lock()
        onFocus?.()
        setFocused(true)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false)
      }}
    >
      <label className={styles.titleRow}>
        {typeof lead === 'function' ? lead(values) : lead}
        <input
          ref={inputRef}
          type="text"
          className={styles.title}
          placeholder={`${label}…`}
          aria-label={label}
          maxLength={maxLength}
          autoComplete="off"
          value={title}
          readOnly={saving}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            // Esc скасовує рядок, а не закриває вікно розділу
            e.preventDefault()
            reset()
            e.currentTarget.blur()
          }}
        />
      </label>
      <div
        className={`${styles.collapse} ${expanded ? styles.collapseOpen : ''}`}
        aria-hidden={!expanded}
      >
        <div className={styles.collapseInner}>
          <div ref={optionsRef} className={styles.options}>
            <div className={styles.pickers}>
              {options?.({ values, set })}
              {onOpen && (
                <button
                  type="button"
                  className={`${styles.picker} ${styles.details}`}
                  title="Створити й відкрити"
                  disabled={!cleanTitle || saving}
                  onClick={showDetails}
                >
                  <EditNoteIcon sx={{ fontSize: 18 }} />
                  <span>Докладніше</span>
                </button>
              )}
            </div>
            <button
              type="submit"
              className={styles.submit}
              aria-label="Додати"
              title="Додати"
              disabled={!cleanTitle || saving}
            >
              <AddIcon sx={{ fontSize: 20 }} />
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
