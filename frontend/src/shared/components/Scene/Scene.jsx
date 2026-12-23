import { FAR, GROUND, HEIGHT, MID, SEA, WIDTH, outline, surface } from './terrain'
import styles from './Scene.module.css'

const R = ({ x, y, w, h, c }) => <rect x={x} y={y} width={w} height={h} className={styles[c]} />

function Tree({ x, tall = 3 }) {
  const y = surface(x)
  return (
    <>
      <R x={x} y={y - tall} w={1} h={tall} c="trunk" />
      <R x={x - 2} y={y - tall - 2} w={5} h={2} c="leaf" />
      <R x={x - 1} y={y - tall - 4} w={3} h={2} c="leafTop" />
    </>
  )
}

function House({ x, w = 9, h = 5 }) {
  const y = surface(x)
  const rows = Math.ceil(w / 2)
  return (
    <>
      <R x={x + w - 3} y={y - h - rows} w={1} h={rows} c="stone" />
      <R x={x} y={y - h} w={w} h={h} c="wall" />
      {Array.from({ length: rows }, (_, i) => (
        <R key={i} x={x - 1 + i} y={y - h - 1 - i} w={w + 2 - i * 2} h={1} c="roof" />
      ))}
      <R x={x + 1} y={y - 3} w={2} h={3} c="trunk" />
      <R x={x + w - 4} y={y - 4} w={2} h={2} c="window" />
    </>
  )
}

function Lighthouse({ x }) {
  const y = surface(x)
  return (
    <>
      <path className={styles.beam} d={`M${x + 2} ${y - 16.5}L-10 ${y - 27}V${y - 11}Z`} />
      <path className={styles.beam} d={`M${x + 3} ${y - 16.5}L138 ${y - 25}V${y - 10}Z`} />
      <R x={x} y={y - 14} w={5} h={14} c="wall" />
      <R x={x} y={y - 12} w={5} h={3} c="roof" />
      <R x={x} y={y - 6} w={5} h={3} c="roof" />
      <R x={x - 1} y={y - 15} w={7} h={1} c="stone" />
      <R x={x + 1} y={y - 18} w={3} h={3} c="lamp" />
      <R x={x} y={y - 19} w={5} h={1} c="roof" />
      <R x={x + 1} y={y - 20} w={3} h={1} c="roof" />
    </>
  )
}

function Rails() {
  return (
    <>
      {Array.from({ length: 17 }, (_, i) => i + 56).map((x) => (
        <g key={x}>
          <R x={x + 0.3} y={surface(x) - 0.3} w={0.4} h={0.3} c="trunk" />
          <R x={x} y={surface(x) - 0.6} w={1} h={0.3} c="rail" />
        </g>
      ))}
      <R x={61} y={surface(61) - 2.5} w={3} h={1.6} c="stone" />
      <R x={61.4} y={surface(61) - 3} w={2.2} h={0.5} c="lamp" />
      <R x={61.3} y={surface(61) - 1} w={0.7} h={0.7} c="trunk" />
      <R x={63} y={surface(61) - 1} w={0.7} h={0.7} c="trunk" />
    </>
  )
}

function Lantern({ x }) {
  const y = surface(x)
  return (
    <>
      <path className={styles.glow} d={`M${x - 1} ${y - 6}h3v1h1v3h-1v1h-3v-1h-1v-3h1z`} />
      <R x={x + 0.35} y={y - 3} w={0.3} h={3} c="trunk" />
      <R x={x} y={y - 4} w={1} h={1} c="lamp" />
    </>
  )
}

const BUILDINGS = {
  house: <House x={46} />,
  forest: [21, 41, 59, 74, 107].map((x, i) => <Tree key={x} x={x} tall={3 + (i % 2)} />),
  rails: <Rails />,
  lighthouse: <Lighthouse x={78} />,
  lanterns: [44, 56, 66, 84].map((x) => <Lantern key={x} x={x} />),
  town: (
    <>
      <House x={29} w={7} h={4} />
      <House x={104} w={8} h={5} />
      <Lantern x={38} />
      <Lantern x={113} />
    </>
  ),
}
const ORDER = Object.keys(BUILDINGS)

const ORES = [
  [18, 42, 'oreBlue'],
  [19, 43, 'oreBlue'],
  [36, 44, 'oreGold'],
  [71, 43, 'oreRed'],
  [72, 43, 'oreRed'],
  [54, 45, 'oreBlue'],
  [110, 42, 'oreGold'],
  [111, 43, 'oreGold'],
]

const DEBRIS = [
  [50, 24, 1],
  [57, 18, 2],
  [63, 25, 1],
  [67, 14, 1],
  [71, 21, 2],
  [79, 26, 1],
]

/**
 * Намальований краєвид на всю ширину батька, притиснутий до низу.
 * time: morning | sunset | night | blast (вирва) | edge (край світу).
 * built: що вже збудовано, ключі BUILDINGS.
 */
export default function Scene({ time = 'morning', built = [], className = '' }) {
  const shape = time === 'blast' ? 'crater' : time === 'edge' ? 'edge' : 'plain'
  const ground = GROUND[shape]
  const intact = shape === 'plain'
  return (
    <svg
      className={`${styles.scene} ${styles[time]} ${className}`}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {shape !== 'edge' && (
        <>
          <path className={styles.far} d={outline(FAR)} />
          <path className={styles.mid} d={outline(MID)} />
        </>
      )}
      {intact && (
        <rect
          className={styles.water}
          x={SEA.from}
          y={HEIGHT - SEA.level}
          width={SEA.to - SEA.from}
          height={SEA.level}
        />
      )}
      <path className={styles.grass} d={outline(ground)} />
      <path className={styles.dirt} d={outline(ground, 1)} />
      <path className={styles.deep} d={outline(ground, 5)} />
      {intact && ORES.map(([x, y, c]) => <R key={`${x}-${y}`} x={x} y={y} w={1} h={1} c={c} />)}

      {shape === 'plain' && [12, 24, 118].map((x) => <Tree key={x} x={x} tall={4} />)}
      {shape === 'crater' && [12, 24, 41, 107, 118].map((x) => <Tree key={x} x={x} />)}
      {shape === 'edge' && [12, 24, 41, 59].map((x) => <Tree key={x} x={x} tall={4} />)}

      {shape === 'crater' && (
        <>
          {DEBRIS.map(([x, y, s]) => (
            <R key={x} x={x} y={y} w={s} h={s} c="dirt" />
          ))}
          <R x={62} y={HEIGHT - 4} w={1} h={2} c="lamp" />
          <R x={65} y={HEIGHT - 3} w={1} h={1} c="roof" />
          <R x={66} y={HEIGHT - 5} w={1} h={2} c="lamp" />
        </>
      )}
      {shape === 'edge' && (
        <>
          <R x={78} y={33} w={3} h={2} c="grass" />
          <R x={78} y={34} w={3} h={2} c="dirt" />
          <R x={86} y={29} w={2} h={1} c="grass" />
          <R x={86} y={30} w={2} h={1} c="dirt" />
          <R x={95} y={35} w={1} h={1} c="dirt" />
        </>
      )}

      {intact &&
        ORDER.filter((key) => built.includes(key)).map((key) => (
          <g key={key} className={styles.building}>
            {BUILDINGS[key]}
          </g>
        ))}
    </svg>
  )
}
