// Нульовий роздільник — невидима «позиція редагування» навколо бейджа.
// Дає змогу ставити каретку й друкувати одразу до/після/між бейджами,
// бо бейдж сам по собі contenteditable=false. Очищається зі значення.
export const ZWS = '\u200B'

export const ZWS_RE = /\u200B/g

export const WORD_CHAR_RE = /[\p{L}\p{N}_]/u

export const isZWSNode = (node) => node.nodeType === Node.TEXT_NODE && node.data === ZWS

// Витягуємо плоский текст із contentEditable зі збереженням переносів рядків (<br>, <div>, <p>).
export function plainText(el) {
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
            i === node.childNodes.length - 1 && (out === '' || out.endsWith('\n'))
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

export const badgeSignature = (segments) =>
  segments
    .filter((s) => s.type === 'loc')
    .map((s) => s.value.toLowerCase())
    .join('\u0000')

export const domBadgeSignature = (el) =>
  Array.from(el.querySelectorAll('[data-loc-badge="true"]'))
    .map((n) => (n.textContent || '').toLowerCase())
    .join('\u0000')

// Walk-фільтр для редагувального вмісту: враховуємо «живі» текстові вузли
// та бейджі (нередаговані елементи) як атомарні юніти. Нульові роздільники
// ігноруються (0 юнітів). Текст усередині бейджа не включаємо окремо.
export const EDITABLE_WALK = {
  acceptNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (isZWSNode(node)) return NodeFilter.FILTER_REJECT
      if (node.parentElement && node.parentElement.isContentEditable === false)
        return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    }
    if (node.nodeType === Node.ELEMENT_NODE && node.isContentEditable === false)
      return NodeFilter.FILTER_ACCEPT
    return NodeFilter.FILTER_SKIP
  },
}

// Кількість юнітів у зоні редагування: кожен символ тексту — 1, кожен бейдж — 1.
export function countUnits(el) {
  const walker = document.createTreeWalker(
    el,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    EDITABLE_WALK,
  )
  let units = 0
  let node
  while ((node = walker.nextNode()))
    units += node.nodeType === Node.TEXT_NODE ? node.textContent.length : 1
  return units
}

// Кількість юнітів перед конкретним вузлом (враховуючи текст і бейджі).
export function unitsBefore(el, targetEl) {
  const walker = document.createTreeWalker(
    el,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    EDITABLE_WALK,
  )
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
export function badgeBeforeCaret(el) {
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
export function badgeAfterCaret(el) {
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
export function caretUnit(el) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return null
  const anchor = sel.anchorNode
  const offset = sel.anchorOffset
  if (anchor === el) return countUnits(el)
  const walker = document.createTreeWalker(
    el,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    EDITABLE_WALK,
  )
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
export function caretPlainIndex(el) {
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
export function placeCaret(el, unitIndex) {
  let remaining = typeof unitIndex === 'number' ? unitIndex : countUnits(el)
  const walker = document.createTreeWalker(
    el,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    EDITABLE_WALK,
  )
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

// Ставимо курсор за позицією у плоскому тексті. Усередину бейджа не можна,
// тож тоді стаємо одразу після нього.
export function placeCaretAtPlain(el, index) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  let remaining = index
  let node
  while ((node = walker.nextNode())) {
    if (isZWSNode(node)) continue
    if (remaining <= node.data.length) {
      const badge = node.parentElement.closest('[data-loc-badge="true"]')
      if (badge) range.setStartAfter(badge)
      else range.setStart(node, remaining)
      range.collapse(true)
      break
    }
    remaining -= node.data.length
  }
  const sel = window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
}
