import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import AddIcon from '@mui/icons-material/Add'
import FitScreenIcon from '@mui/icons-material/FitScreenOutlined'
import RemoveIcon from '@mui/icons-material/Remove'
import RestartAltIcon from '@mui/icons-material/RestartAltOutlined'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import GraphCanvas from './GraphCanvas'
import GraphPanel from './GraphPanel'
import { openLabel, typeMeta } from './graphMeta'
import {
  buildModel,
  computeLayout,
  fitView,
  nodeInDirection,
  nodeRadius,
  zoomAt,
} from './graphModel'
import { useGraphGestures } from './useGraphGestures'
import { clearPositions, loadPositions, savePositions } from './wikiGraphLayout'
import styles from './WikiGraph.module.css'

const LINKED_ONLY = 'linked'
// До цієї кількості підписи на лініях ще читаються всі разом
const EDGE_LABELS_LIMIT = 14

export default function WikiGraph({ worldId, onOpen }) {
  const svgRef = useRef(null)
  const [canvas, setCanvas] = useState(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  // null — граф сам вписується в полотно, доки його не посунули
  const [view, setView] = useState(null)
  const [smooth, setSmooth] = useState(false)
  const [layoutKey, setLayoutKey] = useState(0)
  const [moved, setMoved] = useState(() => new Map())
  const [selectedId, setSelectedId] = useState(null)
  const [hoverId, setHoverId] = useState(null)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(() => new Set())

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.wikiGraph(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/wiki/graph/`).then((r) => r.data),
  })

  const model = useMemo(() => buildModel(data), [data])
  const tall = size.w > 0 && size.w < 560
  const layout = useMemo(
    // layoutKey перераховує розташування після скидання
    () => computeLayout(model, layoutKey >= 0 ? loadPositions(worldId) : null, tall),
    [model, worldId, layoutKey, tall],
  )
  const positions = useMemo(() => {
    const merged = new Map(layout)
    moved.forEach((point, id) => merged.has(id) && merged.set(id, point))
    return merged
  }, [layout, moved])
  const [degrees, radii] = useMemo(() => {
    const counts = new Map(model.nodes.map((n) => [n.id, model.links.get(n.id).length]))
    return [counts, new Map([...counts].map(([id, count]) => [id, nodeRadius(count)]))]
  }, [model])

  const types = useMemo(() => {
    const counts = new Map()
    model.nodes.forEach((n) => counts.set(n.type, (counts.get(n.type) || 0) + 1))
    return [...counts].sort((a, b) => b[1] - a[1])
  }, [model])
  const lonelyCount = model.nodes.filter((n) => degrees.get(n.id) === 0).length

  const [nodes, edges] = useMemo(() => {
    const wanted = [...filters].filter((f) => f !== LINKED_ONLY)
    const shown = model.nodes.filter(
      (n) =>
        (wanted.length === 0 || wanted.includes(n.type)) &&
        (!filters.has(LINKED_ONLY) || degrees.get(n.id) > 0),
    )
    const ids = new Set(shown.map((n) => n.id))
    return [shown, model.edges.filter((e) => ids.has(e.source) && ids.has(e.target))]
  }, [model, filters, degrees])

  useEffect(() => {
    if (!canvas) return undefined
    const measure = () => {
      setSize({ w: canvas.clientWidth, h: canvas.clientHeight })
      // Полотно іншого розміру: старий зсув міг би винести граф за край
      setView(null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [canvas])

  const autoView = useMemo(
    () =>
      fitView(
        nodes.map((n) => positions.get(n.id)),
        size,
        // На вузькому полотні кнопки масштабу закрили б нижні вузли
        tall ? 60 : 0,
      ),
    [nodes, positions, size, tall],
  )
  const currentView = view || autoView

  const moveView = useCallback((next) => {
    setSmooth(false)
    setView(next)
  }, [])

  const selected = nodes.find((n) => n.id === selectedId) || null
  const focusId = nodes.some((n) => n.id === hoverId) ? hoverId : (selected?.id ?? null)
  const neighbours = useMemo(
    () =>
      focusId === null ? null : new Set([focusId, ...model.links.get(focusId).map((l) => l.id)]),
    [focusId, model],
  )
  const query = search.trim().toLowerCase()
  const matches = query ? nodes.filter((n) => n.title.toLowerCase().includes(query)) : null
  const matchIds = matches && new Set(matches.map((n) => n.id))
  const isDimmed = (id) => {
    if (neighbours) return !neighbours.has(id)
    return matchIds ? !matchIds.has(id) : false
  }

  /** Вибирає вузол і, якщо його не видно, плавно підводить до нього полотно. */
  const reveal = (id) => {
    setSelectedId(id)
    if (id === null) return
    const { x, y } = positions.get(id)
    const px = x * currentView.k + currentView.tx
    const py = y * currentView.k + currentView.ty
    const inside = px > 50 && py > 50 && px < size.w - 50 && py < size.h - 70
    if (inside && currentView.k >= 0.5) return
    const k = Math.max(currentView.k, 0.9)
    setSmooth(true)
    setView({ k, tx: size.w / 2 - x * k, ty: size.h / 2 - y * k })
  }

  const selectFromPanel = (id) => {
    // Сусіда могли сховати фільтром: тоді показуємо весь граф
    if (id !== null && !nodes.some((n) => n.id === id)) setFilters(new Set())
    reveal(id)
  }

  const open = (node) => openLabel(node) && onOpen(node)

  const onPointerDown = useGraphGestures({
    svgRef,
    view: currentView,
    positions,
    ready: Boolean(canvas),
    setView: moveView,
    onSelect: setSelectedId,
    onMove: (id, point) => {
      // Без цього граф вписувався б у полотно наново просто під час перетягування
      if (!view) moveView(currentView)
      setMoved((prev) => new Map(prev).set(id, point))
    },
    onMoveEnd: (id, point) => savePositions(worldId, new Map(positions).set(id, point)),
  })

  const zoom = (factor) => {
    setSmooth(true)
    setView(zoomAt(currentView, factor, size.w / 2, size.h / 2))
  }
  const fit = () => {
    setSmooth(true)
    setView(null)
  }
  const resetLayout = () => {
    clearPositions(worldId)
    setMoved(new Map())
    setLayoutKey((key) => key + 1)
    fit()
  }
  const toggleFilter = (key) => {
    setFilters((prev) => {
      const next = new Set(prev)
      if (!next.delete(key)) next.add(key)
      return next
    })
    fit()
  }

  const nodeFrom = (e) => {
    const key = e.target.closest?.('[data-node]')?.getAttribute('data-node')
    return nodes.find((n) => String(n.id) === key)
  }
  const onKeyDown = (e) => {
    const node = nodeFrom(e)
    if (!node) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (node.id === selectedId && e.key === 'Enter') open(node)
      else setSelectedId(node.id)
    } else if (e.key === 'Escape' && selectedId !== null) {
      e.stopPropagation()
      setSelectedId(null)
    } else {
      const next = nodeInDirection(
        nodes.map((n) => n.id),
        positions,
        node.id,
        e.key,
      )
      if (next === null) return
      e.preventDefault()
      reveal(next)
      svgRef.current.querySelector(`[data-node="${next}"]`)?.focus({ preventScroll: true })
    }
  }

  if (isError) {
    return (
      <div className={styles.empty}>
        <p>Не вдалося завантажити граф.</p>
        <button type="button" className={styles.openBtn} onClick={() => refetch()}>
          Спробувати ще
        </button>
      </div>
    )
  }
  if (model.nodes.length === 0) {
    return (
      <div className={styles.empty}>
        <p>
          {isLoading
            ? 'Завантаження графа…'
            : 'Граф складеться сам: додай сторінки й згадай одну в іншій через [[Назва]].'}
        </p>
      </div>
    )
  }

  // Табом заходимо в граф один раз, далі ходимо стрілками
  const tabId =
    selected?.id ??
    nodes.reduce((best, n) => (!best || degrees.get(n.id) > degrees.get(best.id) ? n : best), null)
      ?.id

  return (
    <div className={styles.graph}>
      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.search}
          placeholder="Знайти в графі…"
          aria-label="Знайти в графі"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches?.length) reveal(matches[0].id)
          }}
        />
        <div className={styles.filters} role="group" aria-label="Показати типи">
          {types.map(([type, count]) => {
            const { Icon, label, color } = typeMeta(type)
            return (
              <button
                key={type}
                type="button"
                className={styles.filterChip}
                aria-pressed={filters.has(type)}
                style={{ '--node': color }}
                onClick={() => toggleFilter(type)}
              >
                <Icon aria-hidden="true" />
                {label}
                <span className={styles.filterCount}>{count}</span>
              </button>
            )
          })}
          {lonelyCount > 0 && lonelyCount < model.nodes.length && (
            <button
              type="button"
              className={styles.filterChip}
              aria-pressed={filters.has(LINKED_ONLY)}
              onClick={() => toggleFilter(LINKED_ONLY)}
            >
              Лише зі звʼязками
            </button>
          )}
        </div>
      </div>

      <div className={styles.stage}>
        <div className={styles.canvas} ref={setCanvas}>
          <GraphCanvas
            svgRef={svgRef}
            nodes={nodes}
            edges={edges}
            positions={positions}
            radii={radii}
            degrees={degrees}
            view={currentView}
            smooth={smooth}
            focusId={focusId}
            selectedId={selected?.id ?? null}
            tabId={tabId}
            isDimmed={isDimmed}
            showEdgeLabels={
              focusId === null && edges.filter((e) => e.label).length <= EDGE_LABELS_LIMIT
            }
            onHover={setHoverId}
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
            onDoubleClick={(e) => {
              const node = nodeFrom(e)
              if (node) open(node)
            }}
          />
          {(nodes.length === 0 || matches?.length === 0) && (
            <p className={styles.canvasNote} role="status">
              Нічого не знайдено
            </p>
          )}
          <div className={styles.controls}>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Збільшити"
              onClick={() => zoom(1.3)}
            >
              <AddIcon fontSize="small" />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Зменшити"
              onClick={() => zoom(1 / 1.3)}
            >
              <RemoveIcon fontSize="small" />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Вписати у вікно"
              title="Вписати у вікно"
              onClick={fit}
            >
              <FitScreenIcon fontSize="small" />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Скинути розташування"
              title="Скинути розташування"
              onClick={resetLayout}
            >
              <RestartAltIcon fontSize="small" />
            </button>
          </div>
        </div>
        <GraphPanel model={model} selected={selected} onSelect={selectFromPanel} onOpen={open} />
      </div>
    </div>
  )
}
