import { memo, useId } from 'react'
import { edgeGeometry, labelLines } from './graphModel'
import { isWikiNode, linksLabel, typeMeta } from './graphMeta'
import styles from './WikiGraph.module.css'

const GraphNode = memo(function GraphNode({
  node,
  x,
  y,
  r,
  degree,
  selected,
  dimmed,
  labelScale,
  tabbable,
}) {
  const { Icon, label, color } = typeMeta(node.type)
  const icon = r * 1.05
  const className = [styles.node, selected && styles.nodeSelected, dimmed && styles.dimmed]
    .filter(Boolean)
    .join(' ')
  return (
    <g
      role="button"
      data-node={node.id}
      tabIndex={tabbable ? 0 : -1}
      aria-pressed={selected}
      aria-label={`${node.title}, ${label.toLowerCase()}, ${linksLabel(degree)}`}
      className={className}
      transform={`translate(${x} ${y})`}
      style={{ '--node': color }}
    >
      {/* Коло — сторінка вікі, заокруглений квадрат — елемент світу */}
      {isWikiNode(node) ? (
        <>
          <circle className={styles.halo} r={r + 6} />
          <circle className={styles.shape} r={r} />
        </>
      ) : (
        <>
          <rect
            className={styles.halo}
            x={-r - 5}
            y={-r - 5}
            width={2 * r + 10}
            height={2 * r + 10}
            rx={r * 0.5 + 5}
          />
          <rect className={styles.shape} x={-r} y={-r} width={2 * r} height={2 * r} rx={r * 0.5} />
        </>
      )}
      <Icon
        x={-icon / 2}
        y={-icon / 2}
        // Вкладений svg не всюди слухає розмір із CSS, тож задаємо його й атрибутами
        width={icon}
        height={icon}
        className={styles.nodeIcon}
        style={{ width: icon, height: icon }}
      />
      {labelScale > 0 && (
        <text
          className={styles.nodeLabel}
          y={r + 4 + 14 * labelScale}
          style={{ fontSize: 13.5 * labelScale }}
          aria-hidden="true"
        >
          {labelLines(node.title).map((line, i) => (
            <tspan key={i} x={0} dy={i === 0 ? 0 : 15 * labelScale}>
              {line}
            </tspan>
          ))}
        </text>
      )}
    </g>
  )
})

/** Малює граф. Стан, жести й клавіші живуть у WikiGraph. */
export default function GraphCanvas({
  svgRef,
  nodes,
  edges,
  positions,
  radii,
  degrees,
  view,
  smooth,
  focusId,
  selectedId,
  tabId,
  isDimmed,
  showEdgeLabels,
  onHover,
  ...handlers
}) {
  const markerId = useId()
  const hover = (e) => {
    const key = e.target.closest?.('[data-node]')?.getAttribute('data-node')
    onHover(key === undefined ? null : (nodes.find((n) => String(n.id) === key)?.id ?? null))
  }
  // Здалеку підписи злипаються, тож лишаємо їх найбільшим вузлам і тим, на які дивляться
  const labelled = (id) =>
    view.k >= 0.55 || degrees.get(id) >= 4 || (focusId !== null && !isDimmed(id))

  // На дрібному масштабі підписи зменшуються повільніше за вузли, щоб лишатись читабельними
  const labelScale = Math.min(1.7, Math.max(1, 0.85 / view.k))

  return (
    <svg
      ref={svgRef}
      className={styles.svg}
      role="group"
      aria-label="Граф звʼязків світу"
      onPointerOver={(e) => e.pointerType !== 'touch' && hover(e)}
      onPointerLeave={() => onHover(null)}
      {...handlers}
    >
      <defs>
        {[
          ['', styles.arrow],
          ['-active', styles.arrowActive],
        ].map(([suffix, className]) => (
          <marker
            key={suffix}
            id={`${markerId}${suffix}`}
            viewBox="0 0 10 10"
            refX="4"
            refY="5"
            markerWidth="9"
            markerHeight="9"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M0 0L10 5L0 10Z" className={className} />
          </marker>
        ))}
      </defs>
      <g
        className={smooth ? styles.viewportSmooth : undefined}
        style={{ transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.k})` }}
      >
        {edges.map((edge) => {
          const active = edge.source === focusId || edge.target === focusId
          const { path, labelX, labelY } = edgeGeometry(
            positions.get(edge.source),
            positions.get(edge.target),
            radii.get(edge.source),
            radii.get(edge.target),
          )
          const dimmed = !active && (isDimmed(edge.source) || isDimmed(edge.target))
          return (
            <g key={`${edge.source}>${edge.target}`} className={dimmed ? styles.dimmed : undefined}>
              <path
                d={path}
                className={`${styles.edge} ${edge.kind === 'link' ? styles.edgeMention : ''} ${active ? styles.edgeActive : ''}`}
                markerEnd={`url(#${markerId}${active ? '-active' : ''})`}
              />
              {edge.label && (active || (showEdgeLabels && view.k >= 0.55)) && (
                <text x={labelX} y={labelY + 4} className={styles.edgeLabel}>
                  {edge.label}
                </text>
              )}
            </g>
          )
        })}
        {nodes.map((node) => {
          const { x, y } = positions.get(node.id)
          return (
            <GraphNode
              key={node.id}
              node={node}
              x={x}
              y={y}
              r={radii.get(node.id)}
              degree={degrees.get(node.id)}
              selected={node.id === selectedId}
              dimmed={isDimmed(node.id)}
              labelScale={labelled(node.id) ? labelScale : 0}
              tabbable={node.id === tabId}
            />
          )
        })}
      </g>
    </svg>
  )
}
