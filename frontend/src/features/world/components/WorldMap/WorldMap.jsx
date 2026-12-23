import { useEffect, useMemo, useRef, useState } from 'react'
import AddIcon from '@mui/icons-material/Add'
import FitScreenIcon from '@mui/icons-material/FitScreenOutlined'
import PentagonIcon from '@mui/icons-material/PentagonOutlined'
import RemoveIcon from '@mui/icons-material/Remove'
import StraightenIcon from '@mui/icons-material/StraightenOutlined'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useUnsavedGuard } from '../shared/expandableCardContext'
import { locationDimensions } from '../shared/locationData'
import MapCanvas from './MapCanvas'
import MapLayers from './MapLayers'
import MapPanel from './MapPanel'
import { MAX_MAP_IMAGE_BYTES, categoryMeta, loadLayers, saveLayers, shapeColor } from './mapMeta'
import {
  MAX_ZOOM,
  centerOn,
  clampCoord,
  clusterItems,
  exploredLand,
  fitPoints,
  formatNumber,
  gridStep,
  pathMiddle,
  placeLabels,
  portalDimension,
  portalPoint,
  shapeCenter,
  splitEvents,
  toScreen,
  toWorld,
  zoomAt,
} from './mapModel'
import { useMapData } from './useMapData'
import { useMapGestures } from './useMapGestures'
import { useMapView } from './useMapView'
import styles from './WorldMap.module.css'

const dimensionOf = (item) => item.dimension || 'overworld'
const minPoints = (kind) => (kind === 'area' ? 3 : 2)
const round = (p) => [clampCoord(p.x), clampCoord(p.z)]

/** Пропорції картинки (висота / ширина): без них її не покласти на блоки. */
function useImageRatio(url) {
  const [loaded, setLoaded] = useState({ url: null, ratio: null })
  useEffect(() => {
    if (!url) return undefined
    let alive = true
    const img = new Image()
    img.onload = () => {
      if (alive && img.naturalWidth) {
        setLoaded({ url, ratio: img.naturalHeight / img.naturalWidth })
      }
    }
    img.src = url
    return () => {
      alive = false
    }
  }, [url])
  return loaded.url === url ? loaded.ratio : null
}

/**
 * Мапа світу за координатами локацій.
 * focusId — локація, яку показати одразу; onCreate({ x, z, dimension }) відкриває форму нової.
 */
export default function WorldMap({ worldId, canEdit, focusId = null, onOpenLocation, onCreate }) {
  const data = useMapData(worldId)
  const { locations, events, residents, shapes, images } = data
  const { notify } = useFeedback()
  const { setCanvas, size, view, setView, flyTo } = useMapView()
  const [svg, setSvg] = useState(null)
  const coordsRef = useRef(null)

  const [picked, setPicked] = useState(() =>
    focusId === null ? null : { type: 'location', id: focusId },
  )
  const [chosenDimension, setDimension] = useState(null)
  const [layers, setLayers] = useState(loadLayers)
  const [hidden, setHidden] = useState(() => new Set())
  // Лінійка або контур: { id, kind, points, name, color, stage: 'draw' | 'edit' }
  const [draft, setDraft] = useState(null)
  // Картинка, яку саме кладуть на мапу: { id, file, url, x, z, width }
  const [placing, setPlacing] = useState(null)
  const [cursor, setCursor] = useState(null)

  const focused = locations.find((l) => l.id === focusId)
  // Рядок із шаблону: інакше React Compiler вважає вимір частиною змінного обʼєкта
  const dimension = `${chosenDimension ?? (focused ? dimensionOf(focused) : 'overworld')}`

  const editing = draft?.stage === 'edit'
  const busy = editing || Boolean(placing)
  const guard = useUnsavedGuard(busy)

  /* ---------- Що є в цьому вимірі ---------- */

  const here = useMemo(
    () => locations.filter((l) => dimensionOf(l) === dimension),
    [locations, dimension],
  )
  const { atLocation, loose } = useMemo(
    () =>
      splitEvents(
        events.filter((e) => e.dimension === dimension),
        here,
      ),
    [events, here, dimension],
  )
  const dimensionShapes = useMemo(
    () => shapes.filter((s) => s.dimension === dimension),
    [shapes, dimension],
  )
  const savedImage = images.find((i) => i.dimension === dimension) || null
  const shownImage = placing || (savedImage && { ...savedImage, url: savedImage.image })
  const ratio = useImageRatio(shownImage?.url)

  const land = useMemo(() => {
    if (!layers.land) return null
    const places = [
      ...here.map((l) => ({ x: l.x, z: l.z, tone: categoryMeta(l.category).color })),
      ...loose.map((e) => ({ x: e.x, z: e.z, tone: categoryMeta('other').color })),
    ]
    const roads = dimensionShapes
      .filter((s) => s.kind === 'road')
      .map((s) => ({ points: s.points, tone: shapeColor(s.color) }))
    return exploredLand(places, roads)
  }, [layers.land, here, loose, dimensionShapes])

  // Вибране могли видалити або сховати інші: тоді вибору просто немає
  const selection = useMemo(() => {
    if (!picked) return null
    if (picked.type === 'spot' || picked.type === 'group') return picked
    const source = { location: here, event: events, shape: dimensionShapes }[picked.type]
    const item = source.find((i) => i.id === picked.id)
    return item ? { type: picked.type, item } : null
  }, [picked, here, events, dimensionShapes])
  const selectedKey = selection?.item ? `${selection.type}:${selection.item.id}` : null

  const items = useMemo(() => {
    const score = (l) =>
      (residents.get(l.id)?.length || 0) * 2 + (atLocation.get(l.id)?.length || 0)
    const places = here
      .filter((l) => !hidden.has(categoryMeta(l.category).key))
      .sort((a, b) => score(b) - score(a))
      .map((l) => ({ ...l, key: `location:${l.id}`, type: 'location', label: l.name }))
    const happened = layers.events
      ? loose.map((e) => ({ ...e, key: `event:${e.id}`, type: 'event', label: e.title }))
      : []
    return [...places, ...happened]
      .map((i) => (i.key === selectedKey ? { ...i, solo: true, forced: true } : i))
      .sort((a, b) => Number(Boolean(b.solo)) - Number(Boolean(a.solo)))
  }, [here, loose, hidden, layers.events, residents, atLocation, selectedKey])

  /* ---------- Вигляд ---------- */

  const narrow = size.w > 0 && size.w < 760
  const insets = useMemo(
    () =>
      narrow
        ? { top: 130, right: 0, bottom: 60, left: 0 }
        : { top: 120, right: 350, bottom: 60, left: 10 },
    [narrow],
  )
  const everything = useMemo(() => {
    const points = [
      ...here,
      ...loose,
      ...dimensionShapes.flatMap((s) => s.points.map(([x, z]) => ({ x, z }))),
    ]
    if (points.length === 0 && savedImage) {
      const { x, z, width } = savedImage
      points.push({ x, z }, { x: x + width, z: z + width * (ratio ?? 1) })
    }
    return fitPoints(points, size, insets)
  }, [here, loose, dimensionShapes, savedImage, ratio, size, insets])
  const homeView =
    focused && !chosenDimension ? centerOn(focused.x, focused.z, 1, insets) : everything
  const current = view || homeView

  const goTo = (x, z, k = Math.max(current.k, 0.8)) => flyTo(current, centerOn(x, z, k, insets))
  const zoom = (factor) => {
    const x = insets.left + (size.w - insets.left - insets.right) / 2
    const y = insets.top + (size.h - insets.top - insets.bottom) / 2
    flyTo(current, zoomAt(current, size, factor, x, y))
  }

  const { k } = current
  const groups = useMemo(() => clusterItems(items, k), [items, k])
  const ghosts = useMemo(() => {
    const other = portalDimension(dimension)
    if (!layers.portal || !other) return []
    return locations
      .filter((l) => dimensionOf(l) === other)
      .map((l) => ({ ...l, ...portalPoint(l, other) }))
  }, [layers.portal, locations, dimension])

  const { shown: labels, offsets } = useMemo(
    () =>
      placeLabels(
        [
          ...groups.map((g) => ({
            key: g.key,
            x: g.x,
            z: g.z,
            label: g.items.length === 1 ? g.items[0].label : null,
            forced: g.solo,
          })),
          ...ghosts.map((g) => ({ key: `ghost:${g.id}`, x: g.x, z: g.z, label: g.name })),
        ],
        k,
        dimensionShapes.map((s) => ({
          id: s.id,
          label: s.name,
          ...(s.kind === 'area' ? shapeCenter(s.points) : pathMiddle(s.points)),
        })),
      ),
    [groups, ghosts, k, dimensionShapes],
  )

  /* ---------- Дії ---------- */

  const changeDimension = (next, spot = null) => {
    setDimension(next)
    setDraft(null)
    setPicked(spot && { type: 'spot', ...spot })
    setView(spot ? centerOn(spot.x, spot.z, 1, insets) : null)
  }

  const showLocation = (location) => {
    if (dimensionOf(location) !== dimension) {
      setDimension(dimensionOf(location))
      setView(centerOn(location.x, location.z, 1, insets))
    } else {
      const p = toScreen(current, size, location.x, location.z)
      const visible =
        p.x > insets.left + 30 &&
        p.x < size.w - insets.right - 30 &&
        p.y > insets.top + 20 &&
        p.y < size.h - insets.bottom - 30
      if (!visible || current.k < 0.2) goTo(location.x, location.z)
    }
    setHidden((prev) => {
      const { key } = categoryMeta(location.category)
      return prev.has(key) ? new Set([...prev].filter((c) => c !== key)) : prev
    })
    setPicked({ type: 'location', id: location.id })
  }
  const showShape = (shape) => {
    setPicked({ type: 'shape', id: shape.id })
    flyTo(
      current,
      fitPoints(
        shape.points.map(([x, z]) => ({ x, z })),
        size,
        insets,
      ),
    )
  }
  const showSpot = (point) => {
    setPicked({ type: 'spot', x: point.x, z: point.z })
    goTo(point.x, point.z)
  }

  const startDrawing = (kind, points = []) => {
    if (draft?.kind === kind && draft.stage === 'draw' && points.length === 0) {
      setDraft(null)
      return
    }
    setPicked(null)
    setDraft({
      id: null,
      kind,
      points,
      name: '',
      color: kind === 'area' ? 'moss' : 'sand',
      stage: 'draw',
    })
  }
  const addPoint = (point) =>
    setDraft((d) => {
      const last = d.points.at(-1)
      if (last && last[0] === point[0] && last[1] === point[1]) return d
      return { ...d, points: [...d.points, point] }
    })
  const removePoint = (index) =>
    setDraft((d) =>
      d.stage === 'edit' && d.points.length <= minPoints(d.kind)
        ? d
        : { ...d, points: d.points.filter((_, i) => i !== index) },
    )
  const saveDraft = async () => {
    const { id, kind, points, name, color } = draft
    try {
      const saved = await data.saveShape.mutateAsync({
        ...(id ? { id } : { kind, dimension }),
        name: name.trim(),
        color,
        points,
      })
      setDraft(null)
      setPicked({ type: 'shape', id: saved.id })
    } catch {
      // Помилку вже показала мутація, намальоване лишається
    }
  }

  const pickImage = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення')
      return
    }
    if (file.size > MAX_MAP_IMAGE_BYTES) {
      notify('Файл завеликий, максимум 5 МБ')
      return
    }
    const place = savedImage
      ? { id: savedImage.id, x: savedImage.x, z: savedImage.z, width: savedImage.width }
      : (() => {
          const from = toWorld(current, size, insets.left + 40, insets.top + 20)
          const to = toWorld(current, size, size.w - insets.right - 40, 0)
          return {
            id: null,
            x: clampCoord(from.x),
            z: clampCoord(from.z),
            width: Math.max(16, Math.round(to.x - from.x)),
          }
        })()
    setDraft(null)
    setPicked(null)
    setLayers((l) => ({ ...l, image: true }))
    setPlacing({ ...place, file, url: URL.createObjectURL(file) })
  }
  const placingUrl = placing?.file ? placing.url : null
  useEffect(() => () => placingUrl && URL.revokeObjectURL(placingUrl), [placingUrl])

  const saveImage = async () => {
    const { id, file, x, z, width } = placing
    try {
      await data.saveImage.mutateAsync({
        ...(id ? { id } : { dimension }),
        ...(file && { file }),
        x: clampCoord(x),
        z: clampCoord(z),
        width: Math.max(1, Math.round(width)),
      })
      setPlacing(null)
    } catch {
      // Помилку вже показала мутація
    }
  }

  const updateLayers = (patch) =>
    setLayers((prev) => {
      const next = { ...prev, ...patch }
      saveLayers(next)
      return next
    })

  /* ---------- Жести ---------- */

  const onClick = (hit, world) => {
    svg?.focus({ preventScroll: true })
    const [type, id] = hit ? [hit.slice(0, hit.indexOf(':')), hit.slice(hit.indexOf(':') + 1)] : []
    if (placing) return
    if (draft) {
      if (draft.stage === 'edit') return
      // Клік по локації ставить точку рівно в неї
      const place = type === 'location' && here.find((l) => String(l.id) === id)
      addPoint(round(place || world))
      return
    }
    if (type === 'group') {
      const group = groups.find((g) => g.key === id)
      if (!group) return
      const next = fitPoints(group.items, size, insets, MAX_ZOOM)
      if (next.k <= current.k * 1.05) setPicked({ type: 'group', items: group.items })
      else flyTo(current, next)
      return
    }
    if (type === 'ghost') {
      const ghost = locations.find((l) => String(l.id) === id)
      if (ghost) showLocation(ghost)
      return
    }
    if (type) {
      setPicked({ type, id: Number(id) })
      return
    }
    const [x, z] = round(world)
    setPicked({ type: 'spot', x, z })
  }

  const onDrag = (hit, world, delta) => {
    const [type, index] = hit.split(':')
    if (type === 'image') {
      setPlacing((p) => ({ ...p, x: p.x + delta.x, z: p.z + delta.z }))
      return hit
    }
    if (type === 'image-size') {
      setPlacing((p) => ({ ...p, width: Math.max(16, world.x - p.x) }))
      return hit
    }
    const i = Number(index)
    const point = round(world)
    setDraft((d) => ({
      ...d,
      points:
        type === 'middle'
          ? [...d.points.slice(0, i), point, ...d.points.slice(i)]
          : d.points.map((p, n) => (n === i ? point : p)),
    }))
    return `point:${i}`
  }

  const drawing = draft?.stage === 'draw'
  const onHover = (world) => {
    if (coordsRef.current) {
      coordsRef.current.textContent = world
        ? `${formatNumber(world.x)}, ${formatNumber(world.z)}`
        : ''
    }
    if (drawing) setCursor(world)
  }
  useMapGestures({ svg, size, view: current, setView, onClick, onDrag, onHover })

  const centerPoint = () => {
    const p = toWorld(
      current,
      size,
      insets.left + (size.w - insets.left - insets.right) / 2,
      insets.top + (size.h - insets.top - insets.bottom) / 2,
    )
    return { x: clampCoord(p.x), z: clampCoord(p.z) }
  }
  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const step = 80 / current.k
    const pan = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[e.key]
    if (pan) setView({ ...current, x: current.x + pan[0], z: current.z + pan[1] })
    else if (e.key === '+' || e.key === '=') zoom(1.5)
    else if (e.key === '-') zoom(1 / 1.5)
    else if (e.key === 'Enter') onClick(null, centerPoint())
    else if (e.key === 'Backspace' && drawing && draft.points.length > 0) {
      removePoint(draft.points.length - 1)
    } else return
    e.preventDefault()
  }

  // Esc спершу скасовує крок на мапі й лише потім закриває вікно
  const stepBack = placing
    ? () => setPlacing(null)
    : draft
      ? () => setDraft(null)
      : selection
        ? () => setPicked(null)
        : null
  const stepBackRef = useRef(null)
  useEffect(() => {
    stepBackRef.current = stepBack
  })
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !stepBackRef.current) return
      e.preventDefault()
      stepBackRef.current()
    }
    // Перехоплюємо раніше за вікно картки, яке теж слухає document
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [])

  const image = layers.image && shownImage && ratio ? { ...shownImage, ratio } : null
  const scaleStep = gridStep(current.k, 60)
  const empty = !data.isLoading && here.length === 0 && dimensionShapes.length === 0 && !image

  return (
    <div className={styles.map}>
      <div className={styles.canvas} ref={setCanvas}>
        {size.w > 0 && (
          <MapCanvas
            svgRef={setSvg}
            size={size}
            view={current}
            land={land}
            image={image}
            imageOpacity={layers.opacity}
            editingImage={Boolean(placing)}
            shapes={layers.shapes ? dimensionShapes.filter((s) => s.id !== draft?.id) : []}
            selectedShapeId={selection?.type === 'shape' ? selection.item.id : null}
            groups={groups}
            labels={labels}
            shapeOffsets={offsets}
            ghosts={ghosts}
            selectedKey={selectedKey}
            residents={residents}
            eventsAt={layers.events ? atLocation : new Map()}
            showResidents={layers.residents}
            spot={selection?.type === 'spot' ? selection : null}
            drawing={draft && { ...draft, color: shapeColor(draft.color), editable: editing }}
            cursor={drawing ? cursor : null}
            toolActive={drawing}
            onKeyDown={onKeyDown}
            onDoubleClick={(e) => {
              const hit = e.target.closest?.('[data-hit]')?.getAttribute('data-hit')
              if (editing && hit?.startsWith('point:')) removePoint(Number(hit.slice(6)))
              else if (!hit && !draft && !placing) {
                const rect = svg.getBoundingClientRect()
                flyTo(
                  current,
                  zoomAt(current, size, 2, e.clientX - rect.left, e.clientY - rect.top),
                )
              }
            }}
          />
        )}

        {empty && !selection && !draft && !placing && (
          <p className={styles.note} role="status">
            {canEdit
              ? 'Тут ще порожньо. Натисни на мапу, щоб додати перше місце.'
              : 'У цьому вимірі ще нічого не позначили.'}
          </p>
        )}

        <div className={styles.hud} aria-hidden="true">
          <span ref={coordsRef} className={styles.coords} />
          <span className={styles.scaleRow}>
            <span className={styles.scale} style={{ width: scaleStep * current.k }} />
            {formatNumber(scaleStep)} бл.
          </span>
        </div>

        <div className={styles.dock} role="toolbar" aria-label="Інструменти мапи">
          <button
            type="button"
            className={styles.toolBtn}
            aria-pressed={drawing && draft.kind === 'road'}
            disabled={busy}
            onClick={() => startDrawing('road')}
          >
            <StraightenIcon fontSize="small" />
            <span>Лінійка</span>
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            aria-pressed={drawing && draft.kind === 'area'}
            disabled={busy}
            onClick={() => startDrawing('area')}
          >
            <PentagonIcon fontSize="small" />
            <span>Землі</span>
          </button>
          <span className={styles.dockGap} />
          <button
            type="button"
            className={styles.toolBtn}
            aria-label="Зменшити"
            onClick={() => zoom(1 / 1.7)}
          >
            <RemoveIcon fontSize="small" />
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            aria-label="Збільшити"
            onClick={() => zoom(1.7)}
          >
            <AddIcon fontSize="small" />
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            aria-label="Показати все"
            title="Показати все"
            onClick={() => flyTo(current, everything)}
          >
            <FitScreenIcon fontSize="small" />
          </button>
        </div>
      </div>

      <div className={styles.topbar}>
        <div className={styles.segments} role="group" aria-label="Вимір">
          {locationDimensions.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={styles.segmentBtn}
              aria-pressed={dimension === id}
              onClick={() =>
                dimension !== id &&
                guard(() => {
                  setPlacing(null)
                  changeDimension(id)
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
        <MapLayers
          layers={layers}
          onChange={updateLayers}
          canEdit={canEdit}
          hasImage={Boolean(savedImage)}
          disabled={busy}
          hasPortal={Boolean(portalDimension(dimension))}
          onPickImage={pickImage}
          onAdjustImage={() => {
            setDraft(null)
            setPicked(null)
            updateLayers({ image: true })
            setPlacing({ ...savedImage, url: savedImage.image, file: null })
          }}
          onDeleteImage={() => data.deleteImage(savedImage)}
        />
      </div>

      <MapPanel
        dimension={dimension}
        canEdit={canEdit}
        locations={locations}
        here={here}
        shapes={dimensionShapes}
        residents={residents}
        eventsAt={atLocation}
        hidden={hidden}
        onToggleCategory={(key) =>
          setHidden((prev) => {
            const next = new Set(prev)
            if (!next.delete(key)) next.add(key)
            return next
          })
        }
        selection={selection}
        draft={draft}
        placing={placing}
        saving={data.saveShape.isPending || data.saveImage.isPending}
        onClose={() => setPicked(null)}
        onShowLocation={showLocation}
        onShowShape={showShape}
        onShowSpot={showSpot}
        onShowEvent={(id) => setPicked({ type: 'event', id })}
        onOpenLocation={onOpenLocation}
        onCreate={(point) => onCreate({ x: point.x, z: point.z, dimension })}
        onMeasureFrom={(point) => startDrawing('road', [round(point)])}
        onPortal={(point) => {
          const next = portalPoint(point, dimension)
          changeDimension(portalDimension(dimension), next)
        }}
        onDraftChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
        onDraftCancel={() => setDraft(null)}
        onDraftSave={saveDraft}
        onEditShape={(shape) => {
          setPicked(null)
          setDraft({ ...shape, stage: 'edit' })
        }}
        onDeleteShape={(shape) => {
          setPicked(null)
          data.deleteShape(shape)
        }}
        onPlacingChange={(patch) => setPlacing((p) => ({ ...p, ...patch }))}
        onPlacingCancel={() => setPlacing(null)}
        onPlacingSave={saveImage}
      />
    </div>
  )
}
