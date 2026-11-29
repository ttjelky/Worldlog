import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export const MIN_SLOT_WIDTH = 340
export const LOCKED_CARDS = ['info']

export const CARD_META = {
  info:          { row: 0, slotClass: 'slotTypeInfo' },
  players:       { row: 1, slotClass: 'slotTypePlayers' },
  locations:     { row: 1, slotClass: 'slotTypeLocations' },
  todos:         { row: 2, slotClass: 'slotTypeTodos' },
  history:       { row: 2, slotClass: 'slotTypeHistory' },
  notes:         { row: 3, slotClass: 'slotTypeNotes' },
  projects:      { row: 3, slotClass: 'slotTypeProjects' },
  bookmarks:     { row: 4, slotClass: 'slotTypeBookmarks' },
  ideas:         { row: 4, slotClass: 'slotTypeIdeas' },
  wiki:          { row: 5, slotClass: 'slotTypeWiki' },
  relationships: { row: 5, slotClass: 'slotTypeRelationships' },
}

export const DEFAULT_CARDS = [
  { id: 'info', row: 0 },
  { id: 'players', row: 1 },
  { id: 'locations', row: 1 },
  { id: 'todos', row: 2 },
  { id: 'history', row: 2 },
  { id: 'notes', row: 3 },
  { id: 'projects', row: 3 },
  { id: 'bookmarks', row: 4 },
  { id: 'ideas', row: 4 },
  { id: 'wiki', row: 5 },
  { id: 'relationships', row: 5 },
]

function defaultRowConfigs() {
  const configs = {}
  DEFAULT_CARDS.forEach((card) => {
    if (!configs[card.row]) {
      configs[card.row] = DEFAULT_CARDS.filter((c) => c.row === card.row).length
    }
  })
  return configs
}

function mergeWithDefaults(saved) {
  if (!saved?.cards) return null
  const defaultById = new Map(DEFAULT_CARDS.map((d) => [d.id, d]))
  const seen = new Set()
  const merged = []
  // Зберігаємо порядок карток користувача (інакше DnD скидався б після перезавантаження).
  for (const savedCard of saved.cards) {
    const def = defaultById.get(savedCard?.id)
    if (!def || seen.has(def.id)) continue
    seen.add(def.id)
    merged.push({
      ...def,
      ...savedCard,
      id: def.id,
      hidden: savedCard?.hidden ?? false,
    })
  }
  for (const def of DEFAULT_CARDS) {
    if (!seen.has(def.id)) {
      merged.push({ ...def, hidden: false })
    }
  }
  return {
    cards: merged,
    flexes: saved.flexes || {},
    rowConfigs: saved.rowConfigs || null,
  }
}

function loadLayout(worldId) {
  try {
    const raw = localStorage.getItem(`world-layout-${worldId}`)
    if (raw) return JSON.parse(raw)
  } catch {
    return null
  }
  return null
}

function saveLayout(worldId, data) {
  try {
    localStorage.setItem(`world-layout-${worldId}`, JSON.stringify(data))
  } catch {
    // ігноруємо quota/private-mode помилки localStorage
  }
}

function initialLayout(worldId) {
  const saved = loadLayout(worldId)
  const merged = mergeWithDefaults(saved)
  return (
    merged || {
      cards: DEFAULT_CARDS.map((c) => ({ ...c, hidden: false })),
      flexes: {},
      rowConfigs: null,
    }
  )
}

export function useWorldLayout(worldId, editMode) {
  const [layout, setLayout] = useState(() => initialLayout(worldId))
  const [rowConfigs, setRowConfigs] = useState(() => {
    const saved = loadLayout(worldId)
    return saved?.rowConfigs || defaultRowConfigs()
  })
  const [drag, setDrag] = useState(null)
  const [resize, setResize] = useState(null)
  const boardRef = useRef(null)
  const flipSnapshotRef = useRef(null)
  const saveTimerRef = useRef(null)
  const loadedWorldIdRef = useRef(worldId)

  useEffect(() => {
    if (loadedWorldIdRef.current === worldId) return
    loadedWorldIdRef.current = worldId
    const saved = loadLayout(worldId)
    setLayout(initialLayout(worldId))
    setRowConfigs(saved?.rowConfigs || defaultRowConfigs())
  }, [worldId])

  useEffect(() => {
    if (loadedWorldIdRef.current !== worldId) return undefined
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(
      () => saveLayout(worldId, { ...layout, rowConfigs }),
      300,
    )
    return () => clearTimeout(saveTimerRef.current)
  }, [layout, rowConfigs, worldId])

  // На вузькому екрані px-ширини ламають верстку — чистимо їх.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    const onChange = (e) => {
      if (e.matches) {
        setLayout((prev) =>
          Object.keys(prev.flexes || {}).length ? { ...prev, flexes: {} } : prev,
        )
      }
    }
    if (mq.matches) onChange(mq)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  const handleRowConfigChange = useCallback(
    (rowIndex, newCount) => {
      const newConfigs = { ...rowConfigs, [rowIndex]: newCount }
      setRowConfigs(newConfigs)
      setLayout((prev) => {
        const allVisibleCards = prev.cards.filter((c) => !c.hidden)
        const hiddenCards = prev.cards.filter((c) => c.hidden)
        const row0Cards = allVisibleCards.filter((c) => c.row === 0)
        const restCards = allVisibleCards.filter((c) => c.row > 0)
        const result = row0Cards.map((c) => ({ ...c }))

        let cardIndex = 0
        for (let row = 1; cardIndex < restCards.length; row++) {
          const count = row === rowIndex ? newCount : newConfigs[row] || 2
          for (let i = 0; i < count && cardIndex < restCards.length; i++) {
            result.push({ ...restCards[cardIndex], row })
            cardIndex++
          }
        }

        return { ...prev, cards: [...result, ...hiddenCards], flexes: {}, rowConfigs: newConfigs }
      })
    },
    [rowConfigs],
  )

  const getRowCards = useCallback(
    (row) => layout.cards.filter((c) => c.row === row && !c.hidden),
    [layout.cards],
  )

  const onToggleCard = useCallback((cardId) => {
    setLayout((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === cardId ? { ...c, hidden: !c.hidden } : c)),
    }))
  }, [])

  const onDragStart = (e, cardId) => {
    if (!editMode) return
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', cardId)
    requestAnimationFrame(() => setDrag({ id: cardId }))
  }

  const onDragOver = (e, targetId) => {
    if (!drag || !editMode) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDrag((d) => d && { ...d, over: targetId })
  }

  const onDrop = (e, targetId) => {
    e.preventDefault()
    if (!drag || !editMode) return
    const sourceId = drag.id
    setDrag(null)
    if (sourceId === targetId) return

    const snapshot = {}
    boardRef.current?.querySelectorAll('[data-slot-id]').forEach((el) => {
      const id = el.dataset.slotId
      if (id) snapshot[id] = el.getBoundingClientRect()
    })
    flipSnapshotRef.current = snapshot

    setLayout((prev) => {
      const srcIdx = prev.cards.findIndex((c) => c.id === sourceId)
      const tgtIdx = prev.cards.findIndex((c) => c.id === targetId)
      if (srcIdx === -1 || tgtIdx === -1) return prev

      const nextCards = prev.cards.map((c) => ({ ...c }))
      const srcCard = nextCards[srcIdx]
      const tgtCard = nextCards[tgtIdx]
      const srcRow = srcCard.row
      const tgtRow = tgtCard.row

      // Міняємо місцями і позиції в масиві, і номери рядів — інакше
      // міжрядовий перенос не змінював getRowCards(row).
      nextCards[srcIdx] = { ...tgtCard, row: srcRow }
      nextCards[tgtIdx] = { ...srcCard, row: tgtRow }

      const nextFlexes = { ...prev.flexes }
      if (srcRow === tgtRow) {
        const srcFlex = prev.flexes[sourceId]
        const tgtFlex = prev.flexes[targetId]
        if (srcFlex !== undefined) nextFlexes[targetId] = srcFlex
        else delete nextFlexes[targetId]
        if (tgtFlex !== undefined) nextFlexes[sourceId] = tgtFlex
        else delete nextFlexes[sourceId]
      } else {
        // При переміщенні між рядами з різною кількістю карток скидаємо
        // закріплені px-ширини обох зачеплених рядів, щоб не ламати пропорції.
        nextCards.forEach((c) => {
          if (c.row === srcRow || c.row === tgtRow) {
            delete nextFlexes[c.id]
          }
        })
      }

      return { ...prev, cards: nextCards, flexes: nextFlexes }
    })
  }

  const onDragEnd = () => setDrag(null)

  useLayoutEffect(() => {
    const snapshot = flipSnapshotRef.current
    if (!snapshot) return
    flipSnapshotRef.current = null

    const moves = []
    boardRef.current?.querySelectorAll('[data-slot-id]').forEach((el) => {
      const before = snapshot[el.dataset.slotId]
      if (!before) return
      const after = el.getBoundingClientRect()
      const dx = before.left - after.left
      const dy = before.top - after.top
      const sx = after.width ? before.width / after.width : 1
      const sy = after.height ? before.height / after.height : 1
      const unchanged =
        Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01
      if (!unchanged) moves.push({ el, dx, dy, sx, sy })
    })

    if (moves.length === 0) return

    moves.forEach(({ el, dx, dy, sx, sy }) => {
      el.style.willChange = 'transform'
      el.style.transition = 'none'
      el.style.transformOrigin = 'top left'
      el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`
    })
    void document.body.offsetHeight

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        moves.forEach(({ el }) => {
          el.style.transition = 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)'
          el.style.transform = ''
          const cleanup = () => {
            el.style.transition = ''
            el.style.transformOrigin = ''
            el.style.willChange = ''
            el.removeEventListener('transitionend', cleanup)
          }
          el.addEventListener('transitionend', cleanup)
        })
      })
    })
  }, [layout.cards])

  const onResizeStart = (e, leftId, rightId) => {
    e.preventDefault()
    e.stopPropagation()
    const leftEl = boardRef.current?.querySelector(`[data-slot-id="${leftId}"]`)
    const rightEl = boardRef.current?.querySelector(`[data-slot-id="${rightId}"]`)
    if (!leftEl || !rightEl) return
    setResize({
      leftId,
      rightId,
      startX: e.clientX,
      startLeftW: leftEl.offsetWidth,
      startRightW: rightEl.offsetWidth,
    })
  }

  useEffect(() => {
    if (!resize) return undefined
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const onMove = (e) => {
      const dx = e.clientX - resize.startX
      const totalW = resize.startLeftW + resize.startRightW
      const maxLeft = totalW - MIN_SLOT_WIDTH
      const newLeftW = Math.min(maxLeft, Math.max(MIN_SLOT_WIDTH, resize.startLeftW + dx))
      const newRightW = totalW - newLeftW
      setLayout((prev) => ({
        ...prev,
        flexes: {
          ...prev.flexes,
          [resize.leftId]: newLeftW,
          [resize.rightId]: newRightW,
        },
      }))
    }
    const onUp = () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setResize(null)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [resize])

  const resetLayout = () => {
    const configs = defaultRowConfigs()
    setRowConfigs(configs)
    setLayout({
      cards: DEFAULT_CARDS.map((c) => ({ ...c, hidden: false })),
      flexes: {},
      rowConfigs: configs,
    })
    localStorage.removeItem(`world-layout-${worldId}`)
  }

  return {
    boardRef,
    layout,
    rowConfigs,
    drag,
    resize,
    getRowCards,
    onToggleCard,
    handleRowConfigChange,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onResizeStart,
    resetLayout,
  }
}
