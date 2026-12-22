import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { plural } from '../../../../shared/utils/plural'
import WikiGraphControls from './WikiGraphControls'
import { ZOOM_MAX, ZOOM_MIN } from './wikiGraphRender'
import { useGraphPointer } from './useGraphPointer'
import styles from './WikiGraph.module.css'
import { loadPositions, clearPositions } from './wikiGraphLayout'
import { make, buildGraph } from './wikiGraphRender'

export default function WikiGraph({ worldId, onOpen, onOpenExternal, height, readOnly = false }) {
  const svgRef = useRef(null)
  const canvasRef = useRef(null)
  const viewportRef = useRef(null)
  const viewRef = useRef({ k: 1, tx: 0, ty: 0 })
  const onOpenRef = useRef(onOpen)
  const onOpenExternalRef = useRef(onOpenExternal)
  const readOnlyRef = useRef(readOnly)
  const fitRef = useRef(null)
  const interactionsRef = useRef(null)
  const lastSizeRef = useRef({ w: 0, h: 0 })
  const [sizeKey, setSizeKey] = useState(0)
  const [layoutKey, setLayoutKey] = useState(0)
  const [zoom, setZoom] = useState(1)

  const commitView = useCallback((v) => {
    viewRef.current = v
    setZoom(v.k)
  }, [])

  const apply = useCallback(() => {
    const { k, tx, ty } = viewRef.current
    if (viewportRef.current) {
      viewportRef.current.setAttribute('transform', `translate(${tx}, ${ty}) scale(${k})`)
    }
  }, [])

  useEffect(() => {
    onOpenRef.current = onOpen
    onOpenExternalRef.current = onOpenExternal
  })

  useEffect(() => {
    readOnlyRef.current = readOnly
  }, [readOnly])

  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.wikiGraph(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/wiki/graph/`).then((r) => r.data),
  })

  useEffect(() => {
    const svg = svgRef.current
    const canvas = canvasRef.current
    if (!svg || !canvas || !data) return

    const nodes = data.nodes || []
    const nodeIdSet = new Set(nodes.map((nn) => nn.id))
    const edges = (data.edges || []).filter(
      (e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target),
    )
    if (nodes.length === 0) return

    // viewBox збігається з реальним розміром контейнера: 1 юніт == 1 px,
    // граф може виходити за межі і бути "зрізаним" (кліп по контейнеру).
    const cw = canvas.clientWidth
    const ch = canvas.clientHeight
    svg.setAttribute('viewBox', `0 0 ${cw} ${ch}`)
    viewportRef.current = svg.querySelector('[data-viewport]') || null
    if (!viewportRef.current) {
      viewportRef.current = make('g', { 'data-viewport': '' })
      svg.appendChild(viewportRef.current)
    }

    const built = buildGraph(svg, canvas, viewportRef.current, nodes, edges, loadPositions(worldId))
    interactionsRef.current = built.interactions
    fitRef.current = () => {
      built.fit(viewRef, apply)
      setZoom(viewRef.current.k)
    }
    fitRef.current()

    // Перебудова при зміні розміру полотна (ресайз вікна, модалка, висота)
    const initialRect = canvas.getBoundingClientRect()
    lastSizeRef.current = {
      w: Math.round(initialRect.width),
      h: Math.round(initialRect.height),
    }
    let resizeTimer = null
    const ro = new ResizeObserver(() => {
      if (resizeTimer) clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        const el = canvasRef.current
        if (!el) return
        const r = el.getBoundingClientRect()
        const w = Math.round(r.width)
        const h = Math.round(r.height)
        const last = lastSizeRef.current
        if (w !== last.w || h !== last.h) {
          lastSizeRef.current = { w, h }
          setSizeKey((k) => k + 1)
        }
      }, 150)
    })
    ro.observe(canvas)
    return () => {
      ro.disconnect()
      if (resizeTimer) clearTimeout(resizeTimer)
    }
  }, [data, apply, sizeKey, layoutKey, worldId])

  // ——— Масштабування (колесо) ———
  // data в залежностях: на холодному старті svg ще немає (empty-state),
  // ефект має перезапуститись, коли дані прийдуть і полотно змонтується.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e) => {
      // Масштаб лише з Ctrl/Cmd — інакше колесо гортає сторінку, а не граф
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const v = viewRef.current
      const rect = svg.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12
      const k = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v.k * factor))
      const s = k / v.k
      const tx = px - (px - v.tx) * s
      const ty = py - (py - v.ty) * s
      commitView({ k, tx, ty })
      apply()
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [apply, commitView, data])

  useGraphPointer({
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
  })

  const zoomIn = () => {
    const v = viewRef.current
    const k = Math.min(ZOOM_MAX, v.k * 1.3)
    const rect = svgRef.current.getBoundingClientRect()
    const cx = rect.width / 2
    const cy = rect.height / 2
    const s = k / v.k
    commitView({ k, tx: cx - (cx - v.tx) * s, ty: cy - (cy - v.ty) * s })
    apply()
  }
  const zoomOut = () => {
    const v = viewRef.current
    const k = Math.max(ZOOM_MIN, v.k / 1.3)
    const rect = svgRef.current.getBoundingClientRect()
    const cx = rect.width / 2
    const cy = rect.height / 2
    const s = k / v.k
    commitView({ k, tx: cx - (cx - v.tx) * s, ty: cy - (cy - v.ty) * s })
    apply()
  }
  const resetView = () => {
    if (fitRef.current) fitRef.current()
  }
  const resetLayout = () => {
    if (readOnly) return
    clearPositions(worldId)
    setLayoutKey((k) => k + 1)
  }

  const nodeCount = data?.nodes?.length || 0

  return (
    <div className={styles.graphWrap}>
      {isError ? (
        <p className={styles.empty}>
          Не вдалося завантажити граф. Перевірте зʼєднання та спробуйте оновити сторінку.
        </p>
      ) : nodeCount === 0 ? (
        <p className={styles.empty}>
          {isLoading
            ? 'Завантаження графа…'
            : 'Намалюй граф світу: додай сторінки й згадай одну в іншій через [[Назва]], або звʼяжи елементи світу (персонажі, локації, проєкти…) — звʼязки зʼявляться тут.'}
        </p>
      ) : (
        <div className={styles.canvas} ref={canvasRef} style={height ? { height } : undefined}>
          <WikiGraphControls
            zoom={zoom}
            readOnly={readOnly}
            onFit={resetView}
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onResetLayout={resetLayout}
          />
          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <i className={styles.legendDotWiki} aria-hidden="true" />
              Сторінка
            </span>
            <span className={styles.legendItem}>
              <i className={styles.legendDotExt} aria-hidden="true" />
              Елемент світу
            </span>
            <span className={styles.legendCount}>
              {nodeCount} {plural(nodeCount, ['вузол', 'вузли', 'вузлів'])}
            </span>
          </div>
          <svg ref={svgRef} className={styles.svg} role="group" aria-label="Граф зв'язків світу" />
        </div>
      )}
    </div>
  )
}
