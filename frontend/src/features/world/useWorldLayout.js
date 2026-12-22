import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  MIN_SLOT_WIDTH,
  ROW_HEIGHT_PRESETS,
  DEFAULT_CARDS,
  LAYOUT_PRESETS,
} from './worldLayoutConfig'
import {
  buildRowConfigsFromCards,
  defaultRowConfigs,
  loadLayout,
  saveLayout,
  initialLayout,
  snapRatio,
} from './worldLayoutStorage'

export function useWorldLayout(worldId, editMode) {
  const [layout, setLayout] = useState(() => initialLayout(worldId))
  const [rowConfigs, setRowConfigs] = useState(() => {
    const saved = loadLayout(worldId)
    return saved?.rowConfigs || defaultRowConfigs()
  })
  const [rowHeights, setRowHeights] = useState(() => {
    const saved = loadLayout(worldId)
    return saved?.rowHeights || {}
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
    setRowHeights(saved?.rowHeights || {})
  }, [worldId])

  useEffect(() => {
    if (loadedWorldIdRef.current !== worldId) return undefined
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(
      () => saveLayout(worldId, { ...layout, rowConfigs, rowHeights }),
      300,
    )
    return () => clearTimeout(saveTimerRef.current)
  }, [layout, rowConfigs, rowHeights, worldId])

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

        return { ...prev, cards: [...result, ...hiddenCards], weights: {}, rowConfigs: newConfigs }
      })
    },
    [rowConfigs],
  )

  const handleRowHeightChange = useCallback((rowIndex, size) => {
    if (!ROW_HEIGHT_PRESETS[size]) return
    setRowHeights((prev) => ({ ...prev, [rowIndex]: size }))
  }, [])

  const getRowCards = useCallback(
    (row) => layout.cards.filter((c) => c.row === row && !c.hidden),
    [layout.cards],
  )

  const onToggleCard = useCallback((cardId) => {
    setLayout((prev) => {
      const target = prev.cards.find((c) => c.id === cardId)
      const nextWeights = { ...(prev.weights || {}) }
      if (target) {
        prev.cards.forEach((c) => {
          if (c.row === target.row) delete nextWeights[c.id]
        })
      }
      const nextCards = prev.cards.map((c) => (c.id === cardId ? { ...c, hidden: !c.hidden } : c))
      setRowConfigs(buildRowConfigsFromCards(nextCards))
      return {
        ...prev,
        cards: nextCards,
        weights: nextWeights,
      }
    })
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

      nextCards[srcIdx] = { ...tgtCard, row: srcRow }
      nextCards[tgtIdx] = { ...srcCard, row: tgtRow }

      const nextWeights = { ...(prev.weights || {}) }
      if (srcRow === tgtRow) {
        const srcW = prev.weights?.[sourceId]
        const tgtW = prev.weights?.[targetId]
        if (srcW !== undefined) nextWeights[targetId] = srcW
        else delete nextWeights[targetId]
        if (tgtW !== undefined) nextWeights[sourceId] = tgtW
        else delete nextWeights[sourceId]
      } else {
        nextCards.forEach((c) => {
          if (c.row === srcRow || c.row === tgtRow) {
            delete nextWeights[c.id]
          }
        })
      }

      return { ...prev, cards: nextCards, weights: nextWeights }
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

  const onResizeStart = (e, leftId, rightId, rowCards) => {
    e.preventDefault()
    e.stopPropagation()
    const leftEl = boardRef.current?.querySelector(`[data-slot-id="${leftId}"]`)
    const rightEl = boardRef.current?.querySelector(`[data-slot-id="${rightId}"]`)
    if (!leftEl || !rightEl) return

    const widthsById = {}
    let rowTotalW = 0
    for (const c of rowCards) {
      const el = boardRef.current?.querySelector(`[data-slot-id="${c.id}"]`)
      const w = el ? el.offsetWidth : MIN_SLOT_WIDTH
      widthsById[c.id] = w
      rowTotalW += w
    }
    if (rowTotalW <= 0) return

    setResize({
      leftId,
      rightId,
      rowIds: rowCards.map((c) => c.id),
      widthsById,
      rowTotalW,
      startX: e.clientX,
      startLeftW: leftEl.offsetWidth,
      startRightW: rightEl.offsetWidth,
    })
  }

  // Подвійний клік по розділювачу вирівнює ширину двох сусідніх карток.
  const onResizeEqualize = useCallback((leftId, rightId, rowCards) => {
    const widthsById = {}
    let rowTotalW = 0
    for (const c of rowCards) {
      const el = boardRef.current?.querySelector(`[data-slot-id="${c.id}"]`)
      const w = el ? el.offsetWidth : MIN_SLOT_WIDTH
      widthsById[c.id] = w
      rowTotalW += w
    }
    if (rowTotalW <= 0) return
    const pairAvg = ((widthsById[leftId] || 0) + (widthsById[rightId] || 0)) / 2
    widthsById[leftId] = pairAvg
    widthsById[rightId] = pairAvg
    const scale = rowCards.length / rowTotalW

    setLayout((prev) => {
      const nextWeights = { ...(prev.weights || {}) }
      rowCards.forEach((c) => {
        nextWeights[c.id] = Number((widthsById[c.id] * scale).toFixed(4))
      })
      return { ...prev, weights: nextWeights }
    })
  }, [])

  useEffect(() => {
    if (!resize) return undefined
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const onMove = (e) => {
      const dx = e.clientX - resize.startX
      const pairTotalW = resize.startLeftW + resize.startRightW
      const maxLeft = pairTotalW - MIN_SLOT_WIDTH
      let newLeftW = Math.min(maxLeft, Math.max(MIN_SLOT_WIDTH, resize.startLeftW + dx))
      if (!e.altKey && pairTotalW > 0) {
        const snapped = snapRatio(newLeftW / pairTotalW)
        const snappedW = snapped * pairTotalW
        if (snappedW >= MIN_SLOT_WIDTH && snappedW <= maxLeft) {
          newLeftW = snappedW
        }
      }
      const newRightW = pairTotalW - newLeftW
      const scale = resize.rowIds.length / resize.rowTotalW

      setLayout((prev) => {
        const nextWeights = { ...(prev.weights || {}) }
        for (const id of resize.rowIds) {
          const w =
            id === resize.leftId
              ? newLeftW
              : id === resize.rightId
                ? newRightW
                : resize.widthsById[id]
          nextWeights[id] = Number((w * scale).toFixed(4))
        }
        return { ...prev, weights: nextWeights }
      })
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

  const applyPreset = useCallback((presetId) => {
    const preset = LAYOUT_PRESETS[presetId]
    if (!preset) return
    const cards = preset.cards.map((c) => ({ ...c, hidden: false }))
    const configs = buildRowConfigsFromCards(cards)
    const heights = { ...(preset.rowHeights || {}) }
    setRowConfigs(configs)
    setRowHeights(heights)
    setLayout({
      cards,
      weights: {},
      rowConfigs: configs,
      rowHeights: heights,
    })
  }, [])

  const resetLayout = () => {
    const configs = defaultRowConfigs()
    setRowConfigs(configs)
    setRowHeights({})
    setLayout({
      cards: DEFAULT_CARDS.map((c) => ({ ...c, hidden: false })),
      weights: {},
      rowConfigs: configs,
      rowHeights: {},
    })
    localStorage.removeItem(`world-layout-${worldId}`)
  }

  return {
    boardRef,
    layout,
    rowConfigs,
    rowHeights,
    drag,
    resize,
    getRowCards,
    onToggleCard,
    handleRowConfigChange,
    handleRowHeightChange,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onResizeStart,
    onResizeEqualize,
    applyPreset,
    resetLayout,
  }
}
