/* Блоковий краєвид: одна клітинка SVG дорівнює одному блоку. */
export const WIDTH = 128
export const HEIGHT = 48

// [до якої колонки, висота]
const FRONT = [
  [8, 17],
  [14, 16],
  [20, 15],
  [27, 14],
  [39, 13],
  [66, 12],
  [69, 13],
  [72, 14],
  [85, 15],
  [87, 13],
  [89, 11],
  [101, 9],
  [103, 12],
  [114, 14],
  [119, 15],
  [124, 16],
  [WIDTH, 18],
]

export const SEA = { from: 86, to: 102, level: 12 }

const range = (n) => Array.from({ length: n }, (_, i) => i)
const plain = range(WIDTH).map((x) => FRONT.find(([to]) => x < to)[1])

const CRATER = { center: 64, radius: 17, depth: 11 }
const crater = plain.map((h, x) => {
  const d = Math.abs(x - CRATER.center) / CRATER.radius
  return d < 1 ? Math.max(2, h - Math.round(CRATER.depth * (1 - d * d))) : h
})

/** Край світу: далі колонок просто немає. */
const EDGE_AT = 74
const edge = plain.map((h, x) => (x < EDGE_AT ? h : 0))

export const GROUND = { plain, crater, edge }

const hills = (base, amp, step, phase) =>
  range(WIDTH).map((x) => {
    const c = Math.floor(x / step) * step
    return Math.round(base + amp * (Math.sin(c / 11 + phase) + 0.6 * Math.sin(c / 5 + phase * 2)))
  })

export const FAR = hills(28, 4, 5, 0.4)
export const MID = hills(20, 3, 3, 2.1)

/** Контур шару: сходинки зліва направо, замкнені знизу. */
export function outline(heights, drop = 0) {
  const steps = heights.map((h, x) => `V${HEIGHT - Math.max(0, h - drop)}H${x + 1}`)
  return `M0 ${HEIGHT}${steps.join('')}V${HEIGHT}Z`
}

/** Рівень поверхні (y у SVG) в колонці x. */
export const surface = (x) => HEIGHT - plain[x]

export const EVERYTHING = ['house', 'forest', 'rails', 'lighthouse', 'lanterns', 'town']
