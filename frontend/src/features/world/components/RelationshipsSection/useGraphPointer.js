import { useEffect } from 'react'
import { savePositions } from './wikiGraphLayout'

export function useGraphPointer({
  svgRef,
  canvasRef,
  viewRef,
  fitRef,
  interactionsRef,
  readOnlyRef,
  onOpenRef,
  onOpenExternalRef,
  apply,
  worldId,
  data,
}) {
  // ——— Панорамування фону + dragging/клік вузлів ———
  // data в залежностях з тієї ж причини, що й вище: без цього
  // обробники не вішаються, якщо дані прийшли після монтування.
  useEffect(() => {
    const svg = svgRef.current
    const canvas = canvasRef.current
    if (!svg || !canvas) return

    let pan = null
    let drag = null

    const screenToWorld = (sx, sy) => {
      const v = viewRef.current
      return { x: (sx - v.tx) / v.k, y: (sy - v.ty) / v.k }
    }

    const onBackgroundDown = (e) => {
      if (e.button !== 0) return
      if (e.target !== svg && e.target !== canvas) return
      const v = viewRef.current
      pan = { startX: e.clientX, startY: e.clientY, tx: v.tx, ty: v.ty, moved: false }
    }

    const onNodeDown = (e, g, node) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.button !== 0) return
      // У read-only вузли не тягаємо — лише клік для відкриття.
      if (readOnlyRef.current) {
        drag = { g, node, startX: e.clientX, startY: e.clientY, moved: true, noSave: true }
        return
      }
      drag = {
        g,
        node,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
      }
    }

    const onMove = (e) => {
      if (pan) {
        const dx = e.clientX - pan.startX
        const dy = e.clientY - pan.startY
        if (Math.abs(dx) + Math.abs(dy) > 3) pan.moved = true
        const v = viewRef.current
        viewRef.current = { k: v.k, tx: pan.tx + dx, ty: pan.ty + dy }
        apply()
        return
      }
      if (drag) {
        if (drag.noSave) return
        const dx = e.clientX - drag.startX
        const dy = e.clientY - drag.startY
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true
        const rect = svg.getBoundingClientRect()
        const w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top)
        drag.node.x = w.x
        drag.node.y = w.y
        interactionPosition()
        return
      }
    }

    const openNode = (id) => {
      if (typeof id === 'number') {
        onOpenRef.current?.(id)
      } else if (typeof id === 'string' && id.includes(':')) {
        onOpenExternalRef.current?.(id)
      }
    }

    const onUp = () => {
      if (drag) {
        if (!drag.moved && !drag.noSave) {
          openNode(drag.node.id)
        } else if (drag.noSave) {
          openNode(drag.node.id)
        } else if (interactionsRef.current) {
          // перетягнули — зберігаємо розкладку світу
          savePositions(worldId, interactionsRef.current.simNodes)
        }
        drag = null
      }
      pan = null
    }

    const interactionPosition = () => {
      interactionsRef.current?.position()
    }

    svg.addEventListener('pointerdown', onBackgroundDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)

    // вішаємо pointerdown на вузли (вони перестворюються при перемалюванні,
    // тому глядаємо нового через MutationObserver)
    const attachNodeHandlers = () => {
      if (!interactionsRef.current) return
      interactionsRef.current.nodeEls.forEach((g) => {
        if (g.__handlers) return
        const node = g.__node
        g.addEventListener('pointerdown', (e) => onNodeDown(e, g, node))
        g.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            if (
              typeof node.id === 'number' ||
              (typeof node.id === 'string' && node.id.startsWith('location:'))
            ) {
              e.preventDefault()
              openNode(node.id)
            }
          }
        })
        g.__handlers = true
      })
    }
    attachNodeHandlers()
    const observer = new MutationObserver(attachNodeHandlers)
    observer.observe(svg, { childList: true, subtree: true })

    const onDblClick = (e) => {
      if (e.target !== svg && e.target !== canvas) return
      if (fitRef.current) fitRef.current()
    }
    svg.addEventListener('dblclick', onDblClick)

    return () => {
      svg.removeEventListener('pointerdown', onBackgroundDown)
      svg.removeEventListener('dblclick', onDblClick)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      observer.disconnect()
    }
    // Усі *Ref — стабільні useRef з WikiGraph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apply, worldId, data])
}
