import { useContext, useEffect, useRef, useState } from 'react'
import LocationBadgeText from './LocationBadgeText'
import LocationRichTextEditor from './LocationRichTextEditor'
import MarkdownText from './MarkdownText'
import { hasMarkdown, sourceCaret } from './markdownCaret'
import { placeCaretAtPlain } from './richTextDom'
import { TextFocusContext } from './textFocusContext'
import { useAutosave } from './useAutosave'
import styles from './window.module.css'

const inheritText = {
  padding: '0 8px',
  minHeight: 0,
  overflowY: 'visible',
  font: 'inherit',
  letterSpacing: 'inherit',
  lineHeight: 'inherit',
  color: 'inherit',
}

/**
 * Назва відкритого запису, яку редагують на місці. Без onSave — просто текст.
 * Enter завершує редагування.
 */
export function InlineTitle({ label, value, worldId, locations, maxLength = 200, onSave }) {
  const text = value || ''
  if (!onSave) return <LocationBadgeText text={text} worldId={worldId} locations={locations} />
  return (
    <TitleEditor
      label={label}
      value={text}
      worldId={worldId}
      locations={locations}
      maxLength={maxLength}
      onSave={onSave}
    />
  )
}

function TitleEditor({ label, value, worldId, locations, maxLength, onSave }) {
  const field = useAutosave({ value, onSave: (next) => onSave(next.trim()), required: true })
  return (
    <div
      className={styles.inlineEdit}
      onFocus={field.focus}
      onBlur={field.blur}
      onKeyDown={(e) => {
        // defaultPrevented не перевіряємо: редактор сам гасить перенос рядка
        if (e.key === 'Enter') e.target.blur()
      }}
    >
      <LocationRichTextEditor
        bare
        dark
        worldId={worldId}
        locations={locations}
        label={label}
        placeholder={label}
        value={field.draft}
        onChange={(e) => field.change(e.target.value.replace(/\n/g, ' ').slice(0, maxLength))}
        editableStyle={inheritText}
      />
    </div>
  )
}

/**
 * Текст відкритого запису, який редагують на місці. Без onSave — просто текст.
 *
 * markdown  — поки в тексті не пишуть, показувати розмітку оформленою;
 *             клік ставить курсор туди ж, куди влучили
 * minHeight — висота порожнього поля, щоб у нього було легко влучити. Готовий
 *             текст займає рівно своє місце
 */
export function InlineText({
  label,
  value,
  worldId,
  locations,
  placeholder,
  markdown = false,
  maxLength,
  minHeight = 0,
  onSave,
}) {
  const text = value || ''
  if (onSave) {
    return (
      <TextEditor
        label={label}
        value={text}
        worldId={worldId}
        locations={locations}
        placeholder={placeholder}
        markdown={markdown}
        maxLength={maxLength}
        minHeight={minHeight}
        onSave={onSave}
      />
    )
  }
  if (!text) return null
  return markdown ? (
    <MarkdownText text={text} worldId={worldId} locations={locations} className={styles.markdown} />
  ) : (
    <p className={styles.text}>
      <LocationBadgeText text={text} worldId={worldId} locations={locations} />
    </p>
  )
}

// Рядок і видимий текст до місця, куди клікнули
function clickedPlace(e) {
  const line = e.target.closest?.('[data-line]')
  if (!line) return null
  let node
  let offset
  if (document.caretPositionFromPoint) {
    const position = document.caretPositionFromPoint(e.clientX, e.clientY)
    node = position?.offsetNode
    offset = position?.offset
  } else {
    const range = document.caretRangeFromPoint?.(e.clientX, e.clientY)
    node = range?.startContainer
    offset = range?.startOffset
  }
  if (!node || !line.contains(node)) return { line: Number(line.dataset.line), before: '' }
  const range = document.createRange()
  range.setStart(line, 0)
  range.setEnd(node, offset)
  return { line: Number(line.dataset.line), before: range.toString() }
}

function TextEditor({
  label,
  value,
  worldId,
  locations,
  placeholder,
  markdown,
  maxLength,
  minHeight,
  onSave,
}) {
  const field = useAutosave({ value, onSave })
  const rootRef = useRef(null)
  // Лише на відкритті: під час набору поле не має стрибати
  const [roomy] = useState(!value)
  const height = roomy ? minHeight : 0
  // null — не пишуть; число — куди поставити курсор, щойно зʼявиться редактор
  const focusOnOpen = useContext(TextFocusContext)
  const [caret, setCaret] = useState(focusOnOpen ? value.length : null)
  const formatted = markdown && caret === null && !field.focused && hasMarkdown(field.draft)

  useEffect(() => {
    if (caret === null) return
    const editable = rootRef.current?.querySelector('[contenteditable]')
    // Кілька текстів у новому записі: курсор у першому
    const active = document.activeElement
    if (!editable || active?.hasAttribute('contenteditable')) return
    editable.focus({ preventScroll: true })
    placeCaretAtPlain(editable, caret)
  }, [caret])

  if (formatted) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={`${label}: редагувати`}
        className={styles.inlineFormatted}
        style={{ minHeight: height }}
        onClick={(e) => {
          // Посилання працюють як посилання, а виділений текст лишається виділеним
          if (e.target.closest('button, a') || !window.getSelection()?.isCollapsed) return
          const place = clickedPlace(e)
          setCaret(place ? sourceCaret(field.draft, place.line, place.before) : field.draft.length)
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.target !== e.currentTarget) return
          e.preventDefault()
          setCaret(field.draft.length)
        }}
      >
        <MarkdownText
          text={field.draft}
          worldId={worldId}
          locations={locations}
          className={styles.markdown}
        />
      </div>
    )
  }

  return (
    <div
      ref={rootRef}
      className={`${styles.text} ${styles.inlineEdit}`}
      onFocus={field.focus}
      onBlur={() => {
        setCaret(null)
        field.blur()
      }}
    >
      <LocationRichTextEditor
        bare
        dark
        multiline
        worldId={worldId}
        locations={locations}
        label={label}
        placeholder={placeholder}
        value={field.draft}
        onChange={(e) => field.change(e.target.value.slice(0, maxLength))}
        editableStyle={{ ...inheritText, minHeight: height }}
      />
    </div>
  )
}
