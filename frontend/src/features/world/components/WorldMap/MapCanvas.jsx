import { memo, useMemo } from 'react'
import { typeColors, typeIcons } from '../HistorySection/historyMeta'
import { categoryMeta, shapeColor } from './mapMeta'
import {
  CHUNK,
  formatNumber,
  gridLines,
  gridStep,
  pathMiddle,
  shapeCenter,
  shorten,
} from './mapModel'
import styles from './WorldMap.module.css'

const toPath = (points, at, closed) =>
  `M${points.map(([x, z]) => at(x, z).join(' ')).join('L')}${closed ? 'z' : ''}`

/* ---------- Земля й намальоване ---------- */

const Land = memo(function Land({ land, k, ox, oy }) {
  return (
    <g
      transform={`translate(${-ox} ${-oy}) scale(${k * CHUNK})`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path className={styles.shore} d={land.shore} />
      {land.tones.map(({ tone, path }) => (
        <path key={tone} className={styles.land} style={{ '--tone': tone }} d={path} />
      ))}
      <path className={styles.specks} d={land.specks} />
    </g>
  )
})

const Shapes = memo(function Shapes({ shapes, at, selectedId, offsets }) {
  // Землі під дорогами, інакше дорогу не натиснути
  const ordered = [...shapes].sort((a, b) => a.kind.localeCompare(b.kind))
  return ordered.map((shape) => {
    const area = shape.kind === 'area'
    const d = toPath(shape.points, at, area)
    const center = area ? shapeCenter(shape.points) : pathMiddle(shape.points)
    const [cx, cy] = at(center.x, center.z)
    return (
      <g
        key={shape.id}
        role="button"
        tabIndex={-1}
        aria-label={`${area ? 'Землі' : 'Дорога'} «${shape.name}»`}
        data-hit={`shape:${shape.id}`}
        className={`${styles.shape} ${shape.id === selectedId ? styles.shapeSelected : ''}`}
        style={{ '--tone': shapeColor(shape.color) }}
      >
        {area ? (
          <path className={styles.area} d={d} />
        ) : (
          <>
            <path className={styles.roadHit} d={d} />
            <path className={styles.roadCasing} d={d} />
            <path className={styles.road} d={d} />
          </>
        )}
        {offsets.has(shape.id) && (
          <text
            className={area ? styles.areaLabel : styles.label}
            x={cx}
            y={cy + 5 + offsets.get(shape.id)}
          >
            {shorten(shape.name)}
          </text>
        )}
      </g>
    )
  })
})

/* ---------- Позначки ---------- */

function Marker({ group, at, labelled, selectedKey, residents, eventsAt, showResidents }) {
  const [item] = group.items
  const [x, y] = at(group.x, group.z)
  const selected = item.key === selectedKey
  const className = `${styles.marker} ${selected ? styles.markerSelected : ''}`

  if (group.items.length > 1) {
    return <Cluster group={group} x={x} y={y} />
  }
  if (item.type === 'event') {
    const Icon = typeIcons[item.event_type] || typeIcons.other
    return (
      <g
        role="button"
        tabIndex={-1}
        aria-label={`Подія «${item.title}»`}
        data-hit={item.key}
        className={className}
        transform={`translate(${x} ${y})`}
        style={{ '--tone': typeColors[item.event_type] || typeColors.other }}
      >
        <circle className={styles.touch} r={20} />
        <rect className={styles.eventShape} x={-10} y={-10} width={20} height={20} rx={5} />
        <Icon x={-8} y={-8} width={16} height={16} className={styles.eventIcon} />
        {labelled && (
          <text className={styles.label} y={31}>
            {shorten(item.title)}
          </text>
        )}
      </g>
    )
  }

  const { Icon, color, label } = categoryMeta(item.category)
  const people = showResidents ? residents.get(item.id) || [] : []
  const events = eventsAt.get(item.id)?.length || 0
  return (
    <g
      role="button"
      tabIndex={-1}
      aria-label={`${item.name}, ${label.toLowerCase()}, ${item.x} ${item.z}`}
      data-hit={item.key}
      className={className}
      transform={`translate(${x} ${y})`}
      style={{ '--tone': color }}
    >
      <circle className={styles.touch} r={22} />
      <rect className={styles.halo} x={-21} y={-21} width={42} height={42} rx={15} />
      <rect className={styles.pin} x={-15} y={-15} width={30} height={30} rx={10} />
      <Icon x={-9.5} y={-9.5} width={19} height={19} className={styles.pinIcon} />
      {people.length > 0 && (
        <g transform="translate(14 -14)">
          <circle className={styles.resident} r={9} />
          <text className={styles.residentText} y={4}>
            {people.length > 1 ? people.length : (people[0].nickname || '?')[0].toUpperCase()}
          </text>
        </g>
      )}
      {events > 0 && <circle className={styles.eventDot} cx={-14} cy={-14} r={5} />}
      {labelled && (
        <text className={styles.label} y={31}>
          {shorten(item.name)}
        </text>
      )}
    </g>
  )
}

/** Кільце групи складене з кольорів того, що в ній. */
function Cluster({ group, x, y }) {
  const colors = new Map()
  group.items.forEach((item) => {
    const color =
      item.type === 'event'
        ? typeColors[item.event_type] || typeColors.other
        : categoryMeta(item.category).color
    colors.set(color, (colors.get(color) || 0) + 1)
  })
  const total = group.items.length
  const r = 18
  const length = 2 * Math.PI * r
  let used = 0
  return (
    <g
      role="button"
      tabIndex={-1}
      aria-label={`Група з ${total} місць, наблизити`}
      data-hit={`group:${group.key}`}
      className={styles.marker}
      transform={`translate(${x} ${y})`}
    >
      <circle className={styles.cluster} r={21} />
      {[...colors].map(([color, count]) => {
        const part = (count / total) * length
        const dash = (
          <circle
            key={color}
            className={styles.clusterRing}
            r={r}
            stroke={color}
            strokeDasharray={`${part} ${length - part}`}
            strokeDashoffset={-used}
          />
        )
        used += part
        return dash
      })}
      <text className={styles.clusterText} y={5}>
        {total}
      </text>
    </g>
  )
}

const Markers = memo(function Markers({ groups, labels, ...props }) {
  return groups.map((group) => (
    <Marker key={group.key} group={group} labelled={labels.has(group.key)} {...props} />
  ))
})

const Ghosts = memo(function Ghosts({ ghosts, at, labels }) {
  return ghosts.map((ghost) => {
    const { Icon, color } = categoryMeta(ghost.category)
    const [x, y] = at(ghost.x, ghost.z)
    return (
      <g
        key={ghost.id}
        role="button"
        tabIndex={-1}
        aria-label={`Портал до «${ghost.name}»`}
        data-hit={`ghost:${ghost.id}`}
        className={styles.ghost}
        transform={`translate(${x} ${y})`}
        style={{ '--tone': color }}
      >
        <circle className={styles.ghostShape} r={13} />
        <Icon x={-8} y={-8} width={16} height={16} className={styles.ghostIcon} />
        {labels.has(`ghost:${ghost.id}`) && (
          <text className={styles.label} y={28}>
            {shorten(ghost.name)}
          </text>
        )}
      </g>
    )
  })
})

/* ---------- Малювання ---------- */

function Drawing({ drawing, cursor, at }) {
  const { points, kind, color, editable } = drawing
  const area = kind === 'area'
  const preview = cursor && points.length > 0 ? [...points, [cursor.x, cursor.z]] : points
  return (
    <g style={{ '--tone': color }}>
      {preview.length > 1 && (
        <path className={area ? styles.drawArea : styles.drawLine} d={toPath(preview, at, area)} />
      )}
      {editable &&
        points.slice(area ? 0 : 1).map((point, i) => {
          const from = area ? point : points[i]
          const to = area ? points[(i + 1) % points.length] : point
          const [x, y] = at((from[0] + to[0]) / 2, (from[1] + to[1]) / 2)
          return (
            <g key={`m${i}`} data-hit={`middle:${i + 1}`} className={styles.handle}>
              <circle className={styles.touch} cx={x} cy={y} r={16} />
              <circle className={styles.middle} cx={x} cy={y} r={5} />
            </g>
          )
        })}
      {points.map((point, i) => {
        const [x, y] = at(...point)
        return (
          <g
            key={i}
            data-hit={editable ? `point:${i}` : undefined}
            className={editable ? styles.handle : undefined}
          >
            {editable && <circle className={styles.touch} cx={x} cy={y} r={20} />}
            <circle className={styles.point} cx={x} cy={y} r={editable ? 8 : 5} />
          </g>
        )
      })}
    </g>
  )
}

function Grid({ view, size }) {
  const step = gridStep(view.k)
  const columns = gridLines(view.x, view.k, size.w, step)
  const rows = gridLines(view.z, view.k, size.h, step)
  // Межі чанків мають сенс, лише коли їх видно окремо
  const chunks = view.k * CHUNK >= 22
  return (
    <g aria-hidden="true" className={styles.grid}>
      {chunks &&
        gridLines(view.x, view.k, size.w, CHUNK).map(({ value, at }) => (
          <line key={value} className={styles.chunkLine} x1={at} x2={at} y1={0} y2={size.h} />
        ))}
      {chunks &&
        gridLines(view.z, view.k, size.h, CHUNK).map(({ value, at }) => (
          <line key={value} className={styles.chunkLine} y1={at} y2={at} x1={0} x2={size.w} />
        ))}
      {columns.map(({ value, at }) => (
        <line
          key={value}
          className={value === 0 ? styles.axis : styles.gridLine}
          x1={at}
          x2={at}
          y1={0}
          y2={size.h}
        />
      ))}
      {rows.map(({ value, at }) => (
        <line
          key={value}
          className={value === 0 ? styles.axis : styles.gridLine}
          y1={at}
          y2={at}
          x1={0}
          x2={size.w}
        />
      ))}
      {columns
        .filter(({ at }) => at > 60)
        .map(({ value, at }) => (
          <text key={value} className={styles.gridText} x={at + 5} y={size.h - 8}>
            {formatNumber(value)}
          </text>
        ))}
      {rows
        .filter(({ at }) => at < size.h - 80)
        .map(({ value, at }) => (
          <text key={value} className={styles.gridText} x={8} y={at - 5}>
            {formatNumber(value)}
          </text>
        ))}
    </g>
  )
}

/** Малює мапу. Стан, жести й клавіші живуть у WorldMap. */
export default function MapCanvas({
  svgRef,
  size,
  view,
  land,
  image,
  imageOpacity,
  editingImage,
  shapes,
  selectedShapeId,
  groups,
  labels,
  shapeOffsets,
  ghosts,
  selectedKey,
  residents,
  eventsAt,
  showResidents,
  spot,
  drawing,
  cursor,
  toolActive,
  ...handlers
}) {
  const { k } = view
  // Шари малюються відносно великої клітинки, а не центру: поки мапу тягнуть,
  // їх лише зсуває transform, а далеко від нуля числа лишаються малими й точними
  const ox = Math.round((view.x * k) / 4096) * 4096
  const oy = Math.round((view.z * k) / 4096) * 4096
  const at = useMemo(() => (x, z) => [x * k - ox, z * k - oy], [k, ox, oy])
  const shift = `translate(${size.w / 2 - view.x * k + ox} ${size.h / 2 - view.z * k + oy})`
  const [zeroX, zeroY] = at(0, 0)

  return (
    <svg
      ref={svgRef}
      className={`${styles.svg} ${toolActive ? styles.svgTool : ''}`}
      role="application"
      aria-roledescription="мапа"
      aria-label="Мапа світу. Стрілки рухають, плюс і мінус масштабують, Enter ставить точку в центрі"
      tabIndex={0}
      {...handlers}
    >
      <g transform={shift}>
        {land && <Land land={land} k={k} ox={ox} oy={oy} />}
        {image && (
          <g
            data-hit={editingImage ? 'image' : undefined}
            className={editingImage ? styles.handle : undefined}
          >
            <image
              href={image.url}
              x={at(image.x, image.z)[0]}
              y={at(image.x, image.z)[1]}
              width={image.width * k}
              height={image.width * image.ratio * k}
              preserveAspectRatio="none"
              opacity={imageOpacity}
              className={styles.image}
            />
          </g>
        )}
      </g>
      <Grid view={view} size={size} />
      <g transform={shift}>
        <Shapes shapes={shapes} at={at} selectedId={selectedShapeId} offsets={shapeOffsets} />
        <g transform={`translate(${zeroX} ${zeroY})`} aria-hidden="true">
          <path className={styles.zero} d="M-7 0H7M0 -7V7" />
          <text className={styles.zeroText} x={10} y={-8}>
            0, 0
          </text>
        </g>
        <Ghosts ghosts={ghosts} at={at} labels={labels} />
        <Markers
          groups={groups}
          labels={labels}
          at={at}
          selectedKey={selectedKey}
          residents={residents}
          eventsAt={eventsAt}
          showResidents={showResidents}
        />
        {spot && (
          <g
            className={styles.spot}
            transform={`translate(${at(spot.x, spot.z).join(' ')})`}
            aria-hidden="true"
          >
            <circle className={styles.spotRing} r={14} />
            <circle className={styles.spotDot} r={4} />
          </g>
        )}
        {drawing && <Drawing drawing={drawing} cursor={cursor} at={at} />}
        {image && editingImage && <ImageFrame at={at} image={image} k={k} />}
      </g>
    </svg>
  )
}

function ImageFrame({ at, image, k }) {
  const [x, y] = at(image.x, image.z)
  const w = image.width * k
  const h = w * image.ratio
  return (
    <>
      <rect className={styles.imageFrame} x={x} y={y} width={w} height={h} />
      <g data-hit="image-size" className={styles.resizeHandle}>
        <circle className={styles.touch} cx={x + w} cy={y + h} r={22} />
        <circle className={styles.point} cx={x + w} cy={y + h} r={9} />
      </g>
    </>
  )
}
