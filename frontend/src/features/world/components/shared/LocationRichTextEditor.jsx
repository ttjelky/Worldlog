import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PlaceOutlined as PlaceOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import { useLocations, categoryLabel } from './locationData'
import { segmentLocationText } from './locationSegments'
import { useLocationViewer } from './LocationViewer'
import styles from './LocationRichTextEditor.module.css'

const ENTER = 'Enter'
const TAB = 'Tab'
const UP = 'ArrowUp'
const DOWN = 'ArrowDown'
const ESCAPE = 'Escape'

// Нульовий роздільник — невидима «позиція редагування» навколо бейджа.
// Дає змогу ставити каретку й друкувати одразу до/після/між бейджами,
// бо бейдж сам по собі contenteditable=false. Очищається зі значення.
const ZWS = '\u200B'
const ZWS_RE = /\u200B/g
const WORD_CHAR_RE = /[\p{L}\p{N}_]/u

const isZWSNode = (node) => node.nodeType === Node.TEXT_NODE && node.data === ZWS

// Витягуємо плоский текст із contentEditable зі збереженням переносів рядків (<br>, <div>, <p>).
function plainText(el) {
  if (!el) return ''
  let out = ''
  const walk = (node, isRoot = false) => {
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i]
      if (child.nodeType === Node.TEXT_NODE) {
        out += child.data.replace(ZWS_RE, '')
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName
        if (tag === 'BR') {
          // Службовий <br> у кінці блоку або порожнього редактора не додає зайвого \n.
          const isTrailingSentinel =
            i === node.childNodes.length - 1 &&
            (out === '' || out.endsWith('\n'))
          if (!isTrailingSentinel) out += '\n'
        } else if (child.isContentEditable === false) {
          out += (child.textContent || '').replace(ZWS_RE, '')
        } else if (tag === 'DIV' || tag === 'P') {
          if (!isRoot || (i > 0 && !out.endsWith('\n'))) out += '\n'
          walk(child, false)
        } else {
          walk(child, false)
        }
      }
    }
  }
  walk(el, true)
  return out
}

const badgeSignature = (segments) =>
  segments
    .filter((s) => s.type === 'loc')
    .map((s) => s.value.toLowerCase())
    .join('\u0000')

const domBadgeSignature = (el) =>
  Array.from(el.querySelectorAll('[data-loc-badge="true"]'))
    .map((n) => (n.textContent || '').toLowerCase())
    .join('\u0000')

// Walk-фільтр для редагувального вмісту: враховуємо «живі» текстові вузли
// та бейджі (нередаговані елементи) як атомарні юніти. Нульові роздільники
// ігноруються (0 юнітів). Текст усередині бейджа не включаємо окремо.
const EDITABLE_WALK = {
  acceptNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (isZWSNode(node)) return NodeFilter.FILTER_REJECT
      if (node.parentElement && node.parentElement.isContentEditable === false) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    }
    if (node.nodeType === Node.ELEMENT_NODE && node.isContentEditable === false) return NodeFilter.FILTER_ACCEPT
    return NodeFilter.FILTER_SKIP
  },
}

// Кількість юнітів у зоні редагування: кожен символ тексту — 1, кожен бейдж — 1.
function countUnits(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, EDITABLE_WALK)
  let units = 0
  let node
  while ((node = walker.nextNode())) units += node.nodeType === Node.TEXT_NODE ? node.textContent.length : 1
  return units
}

// Кількість юнітів перед конкретним вузлом (враховуючи текст і бейджі).
function unitsBefore(el, targetEl) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, EDITABLE_WALK)
  let units = 0
  let node
  while ((node = walker.nextNode())) {
    if (node === targetEl) return units
    units += node.nodeType === Node.TEXT_NODE ? node.textContent.length : 1
  }
  return units
}

// Бейдж, що стоїть безпосередньо перед кареткою (між ним і кареткою лише
// нульові роздільники/нічого). Якщо такого немає — null.
function badgeBeforeCaret(el) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return null
  if (!sel.getRangeAt(0).collapsed) return null
  const anchor = sel.anchorNode
  if (anchor.nodeType !== Node.TEXT_NODE) return null
  let node
  if (anchor.data === ZWS) {
    node = anchor.previousSibling
  } else {
    if (sel.anchorOffset !== 0) return null
    node = anchor.previousSibling
  }
  while (node && node.nodeType === Node.TEXT_NODE && node.data === ZWS) node = node.previousSibling
  if (node && node.nodeType === Node.ELEMENT_NODE && node.isContentEditable === false) return node
  return null
}

// Бейдж, що стоїть безпосередньо після каретки (між ним і кареткою лише
// нульові роздільники/нічого). Якщо такого немає — null.
function badgeAfterCaret(el) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return null
  if (!sel.getRangeAt(0).collapsed) return null
  const anchor = sel.anchorNode
  if (anchor.nodeType !== Node.TEXT_NODE) return null
  let node
  if (anchor.data === ZWS) {
    node = anchor.nextSibling
  } else {
    if (sel.anchorOffset !== anchor.data.length) return null
    node = anchor.nextSibling
  }
  while (node && node.nodeType === Node.TEXT_NODE && node.data === ZWS) node = node.nextSibling
  if (node && node.nodeType === Node.ELEMENT_NODE && node.isContentEditable === false) return node
  return null
}

// Позиція курсора в «юнітному» просторі (бейдж = один атом).
function caretUnit(el) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return null
  const anchor = sel.anchorNode
  const offset = sel.anchorOffset
  if (anchor === el) return countUnits(el)
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, EDITABLE_WALK)
  let units = 0
  let node
  while ((node = walker.nextNode())) {
    if (node === anchor) return units + (node.nodeType === Node.TEXT_NODE ? offset : 1)
    units += node.nodeType === Node.TEXT_NODE ? node.textContent.length : 1
  }
  return units
}

// Позиція курсора (в символах плоского тексту) — для слова/запиту.
// Нульові роздільники не рахуються.
function caretPlainIndex(el) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return null
  const anchor = sel.anchorNode
  const offset = sel.anchorOffset
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let count = 0
  let node
  while ((node = walker.nextNode())) {
    if (node === anchor) {
      if (isZWSNode(node)) return count
      return count + offset
    }
    if (isZWSNode(node)) continue
    count += node.textContent.length
  }
  return count
}

// Ставимо курсор на юнітну позицію `unitIndex`, ніколи не всередину бейджа.
// Backspace поруч з бейджем (contentEditable=false) видаляє його атомарно.
function placeCaret(el, unitIndex) {
  let remaining = typeof unitIndex === 'number' ? unitIndex : countUnits(el)
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, EDITABLE_WALK)
  const range = document.createRange()
  let placed = false
  let node
  while ((node = walker.nextNode())) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (remaining <= node.textContent.length) {
        range.setStart(node, remaining)
        placed = true
        break
      }
      remaining -= node.textContent.length
    } else {
      if (remaining < 1) {
        range.setStartBefore(node)
        placed = true
        break
      }
      if (remaining === 1) {
        range.setStartAfter(node)
        placed = true
        break
      }
      remaining -= 1
    }
  }
  if (!placed) {
    range.selectNodeContents(el)
    range.collapse(false)
  } else {
    range.collapse(true)
  }
  const sel = window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
}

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
      } else if (
        e.key === ENTER ||
        e.key === TAB
      ) {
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
            className={styles.popup}
            ref={popupRef}
            style={{ top: popupPos.top, left: popupPos.left, width: popupPos.width, maxHeight: popupPos.maxHeight }}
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
