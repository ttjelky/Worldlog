import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import { useLocations, categoryLabel } from './locationData'
import { segmentLocationText } from './locationSegments'
import { useLocationViewer } from './locationViewerContext'
import styles from './LocationRichTextEditor.module.css'
import {
  ZWS,
  WORD_CHAR_RE,
  isZWSNode,
  plainText,
  badgeSignature,
  domBadgeSignature,
  countUnits,
  unitsBefore,
  badgeBeforeCaret,
  badgeAfterCaret,
  caretUnit,
  caretPlainIndex,
  placeCaret,
} from './richTextDom'

const ENTER = 'Enter'
const TAB = 'Tab'
const UP = 'ArrowUp'
const DOWN = 'ArrowDown'
const ESCAPE = 'Escape'

export default function LocationRichTextEditor({
  worldId,
  locations: locationsProp,
  value = '',
  onChange,
  label,
  multiline = false,
  minRows,
  maxRows,
  placeholder = '',
  required,
  autoFocus,
  // Темний варіант для редагування прямо на кольоровій картці
  // (білий текст на напівпрозорому фоні замість світлого діалогу).
  dark = false,
  // Bare-варіант у дусі Notion/Apple Notes: без рамки й плаваючого
  // лейбла — текст виглядає як звичайний контент, типографіка
  // задається через editableStyle.
  bare = false,
  // Додаткові inline-стилі зони редагування (розмір/колір шрифту тощо).
  editableStyle,
  // Клас меню згадок: воно в порталі й не бачить кольорів вікі.
  popupClassName = '',
}) {
  const { data: fetchedLocations = [] } = useLocations(worldId)
  const locations = locationsProp ?? fetchedLocations
  const { openLocation } = useLocationViewer()

  const editableRef = useRef(null)
  const popupRef = useRef(null)
  const isComposingRef = useRef(false)
  const forceSyncRef = useRef(true)
  const [focused, setFocused] = useState(false)
  const [caretIdx, setCaretIdx] = useState(null)
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0, width: 0 })

  const rebuildDom = useCallback(
    (el, plain, caretTarget) => {
      el.innerHTML = ''
      const segments = segmentLocationText(plain, locations)
      for (const seg of segments) {
        if (seg.type === 'text') {
          if (seg.value) el.appendChild(document.createTextNode(seg.value))
        } else if (seg.location) {
          el.appendChild(document.createTextNode(ZWS))
          const b = document.createElement('span')
          b.className = styles.badge
          b.dataset.locBadge = 'true'
          b.contentEditable = 'false'
          b.textContent = seg.value
          b.title = `Відкрити локацію «${seg.value}» (${categoryLabel(seg.location.category)})`
          b.addEventListener('click', (e) => {
            e.stopPropagation()
            openLocation(seg.location)
          })
          el.appendChild(b)
          el.appendChild(document.createTextNode(ZWS))
        }
      }
      if (document.activeElement === el) {
        placeCaret(el, caretTarget ?? countUnits(el))
      }
    },
    [locations, openLocation],
  )

  // Синхронізуємо DOM лише при зовнішній зміні value/locations або коли реально
  // змінився набір бейджів після завершення слова — так не ламаються Ctrl+Z, IME та Enter.
  useEffect(() => {
    const el = editableRef.current
    if (!el || isComposingRef.current) return
    const plain = value ?? ''
    const currentText = plainText(el)
    const targetSegments = segmentLocationText(plain, locations)
    const textMatches = currentText === plain
    const badgesMatch = domBadgeSignature(el) === badgeSignature(targetSegments)

    if (!forceSyncRef.current && textMatches && badgesMatch) {
      return
    }

    // Під час активного набору всередині слова не перебудовуємо DOM до пробілу/розділового знаку чи blur.
    if (!forceSyncRef.current && textMatches && document.activeElement === el) {
      const idx = caretPlainIndex(el)
      const prevChar = idx != null && idx > 0 ? plain[idx - 1] : ''
      if (prevChar && WORD_CHAR_RE.test(prevChar)) {
        return
      }
    }

    forceSyncRef.current = false
    rebuildDom(el, plain, caretIdx)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, locations])

  const suggestions = useMemo(() => {
    const q = query.trim()
    if (q.length < 3) return []
    const list = []
    for (const l of locations) {
      if (list.length >= 8) break
      if (l.name && l.name.toLowerCase().includes(q.toLowerCase())) list.push(l.name)
    }
    return list
  }, [query, locations])

  const updateCaretAndQuery = useCallback(() => {
    const el = editableRef.current
    if (!el) return
    setCaretIdx(caretUnit(el))
    const plainIdx = caretPlainIndex(el)
    if (plainIdx != null) {
      const text = plainText(el)
      let start = plainIdx
      while (start > 0 && !/\s/.test(text[start - 1])) start--
      setQuery(text.slice(start, plainIdx))
    }
  }, [])

  const handleInput = useCallback(() => {
    if (isComposingRef.current) return
    const el = editableRef.current
    if (!el) return
    setCaretIdx(caretUnit(el))
    onChange?.({ target: { value: plainText(el) } })
    const plainIdx = caretPlainIndex(el)
    if (plainIdx != null) {
      const text = plainText(el)
      let start = plainIdx
      while (start > 0 && !/\s/.test(text[start - 1])) start--
      setQuery(text.slice(start, plainIdx))
    }
    setHighlight(0)
  }, [onChange])

  const onCompositionStart = useCallback(() => {
    isComposingRef.current = true
  }, [])

  const onCompositionEnd = useCallback(() => {
    isComposingRef.current = false
    handleInput()
  }, [handleInput])

  const commitToken = useCallback(
    (replacement) => {
      const el = editableRef.current
      if (!el) return
      const text = plainText(el)
      const plainIdx = caretPlainIndex(el) ?? text.length
      let start = plainIdx
      while (start > 0 && !/\s/.test(text[start - 1])) start--
      const next = `${text.slice(0, start)}${replacement}${text.slice(plainIdx)}`
      const curUnit = caretUnit(el) ?? countUnits(el)
      const unitStart = curUnit - (plainIdx - start)
      forceSyncRef.current = true
      setCaretIdx(unitStart + 1)
      setQuery('')
      onChange?.({ target: { value: next } })
    },
    [onChange],
  )

  const removeBadge = useCallback(
    (badgeEl, caretUnitPos) => {
      const el = editableRef.current
      if (!el) return
      const prev = badgeEl.previousSibling
      const next = badgeEl.nextSibling
      badgeEl.remove()
      if (prev && isZWSNode(prev)) prev.remove()
      if (next && isZWSNode(next)) next.remove()
      setCaretIdx(caretUnitPos)
      setQuery('')
      setHighlight(0)
      onChange?.({ target: { value: plainText(el) } })
    },
    [onChange],
  )

  const handleKeyDown = useCallback(
    (e) => {
      const el = editableRef.current
      if (e.key === 'Backspace') {
        const badge = badgeBeforeCaret(el)
        if (badge) {
          e.preventDefault()
          const unitPos = unitsBefore(el, badge)
          removeBadge(badge, unitPos)
          return
        }
      } else if (e.key === 'Delete') {
        const badge = badgeAfterCaret(el)
        if (badge) {
          e.preventDefault()
          const unitPos = unitsBefore(el, badge)
          removeBadge(badge, unitPos)
          return
        }
      }
      if (suggestions.length === 0) {
        if (e.key === ESCAPE) setQuery('')
        if (e.key === ENTER && !multiline && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault()
        }
        return
      }
      if (e.key === DOWN) {
        e.preventDefault()
        setHighlight((h) => (h + 1) % suggestions.length)
      } else if (e.key === UP) {
        e.preventDefault()
        setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length)
      } else if (e.key === ENTER || e.key === TAB) {
        // Ctrl/Cmd+Enter зарезервовано для «зберегти» у батьківській формі.
        if (e.metaKey || e.ctrlKey || e.altKey) return
        e.preventDefault()
        commitToken(suggestions[highlight])
      } else if (e.key === ESCAPE) {
        setQuery('')
      }
    },
    [suggestions, highlight, commitToken, removeBadge, multiline],
  )

  // Вставляємо лише текст: стилі й розмітка з інших сайтів тут зайві
  const handlePaste = useCallback(
    (e) => {
      const text = e.clipboardData?.getData('text/plain')
      if (!text) return
      e.preventDefault()
      const clean = text.replace(/\r\n?/g, '\n')
      document.execCommand('insertText', false, multiline ? clean : clean.replace(/\n+/g, ' '))
    },
    [multiline],
  )

  const onFocus = useCallback(() => {
    setFocused(true)
    // Відложено, щоб SVG/label встигли перемалюватися
    requestAnimationFrame(updateCaretAndQuery)
  }, [updateCaretAndQuery])
  const onBlur = useCallback(() => {
    setFocused(false)
    setQuery('')
    const el = editableRef.current
    if (el && !isComposingRef.current) {
      const plain = plainText(el)
      const targetSegments = segmentLocationText(plain, locations)
      if (domBadgeSignature(el) !== badgeSignature(targetSegments)) {
        rebuildDom(el, plain, null)
      }
    }
  }, [locations, rebuildDom])
  const onMouseUp = useCallback(() => {
    updateCaretAndQuery()
  }, [updateCaretAndQuery])
  const onKeyUp = useCallback(() => {
    updateCaretAndQuery()
  }, [updateCaretAndQuery])

  const rowStyle = {}
  if (multiline) {
    rowStyle.minHeight = (minRows ?? 2) * 24 + 20
    if (maxRows) rowStyle.maxHeight = maxRows * 24 + 20
    rowStyle.overflowY = 'auto'
  }

  const showPopup = focused && suggestions.length > 0

  // Позиція попапу — безвідносно до батьківських контейнерів (портал у body).
  // Використовуємо viewport-координати input, тож попап завжди поверх усього.
  useEffect(() => {
    if (!showPopup) return
    const reposition = () => {
      const el = editableRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const height = Math.min(240, suggestions.length * 44 + 12)
      let top = rect.bottom + 6
      if (top + height > window.innerHeight - 8) {
        top = rect.top - height - 6
      }
      setPopupPos({
        top,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.min(240, window.innerHeight - 22 - top),
      })
    }
    reposition()
    window.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
    return () => {
      window.removeEventListener('scroll', reposition, true)
      window.removeEventListener('resize', reposition)
    }
  }, [showPopup, suggestions.length])

  return (
    <div
      className={`${styles.root} ${focused ? styles.focused : ''} ${dark ? styles.dark : ''} ${
        bare ? styles.bare : ''
      }`}
    >
      <div
        ref={editableRef}
        className={`${styles.editable} ${multiline ? styles.multiline : ''}`}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline={multiline || undefined}
        aria-label={bare ? label : undefined}
        data-placeholder={placeholder}
        style={{ ...rowStyle, ...editableStyle }}
        onInput={handleInput}
        onCompositionStart={onCompositionStart}
        onCompositionEnd={onCompositionEnd}
        onKeyDown={handleKeyDown}
        onKeyUp={onKeyUp}
        onPaste={handlePaste}
        onFocus={onFocus}
        onBlur={onBlur}
        onMouseUp={onMouseUp}
        autoFocus={autoFocus}
      />
      {!bare && (
        <label className={`${styles.label} ${focused || value ? styles.labelFloat : ''}`}>
          {label}
          {required && <span className={styles.required}> *</span>}
        </label>
      )}

      {showPopup &&
        createPortal(
          <div
            className={`${styles.popup} ${popupClassName}`}
            ref={popupRef}
            style={{
              top: popupPos.top,
              left: popupPos.left,
              width: popupPos.width,
              maxHeight: popupPos.maxHeight,
            }}
          >
            {suggestions.map((s, i) => (
              <button
                key={s}
                type="button"
                className={`${styles.option} ${i === highlight ? styles.optionActive : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault()
                  commitToken(s)
                }}
                onMouseEnter={() => setHighlight(i)}
              >
                <PlaceOutlinedIcon fontSize="small" />
                {s}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}
