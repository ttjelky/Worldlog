// Спокійні кольори, на яких біла літера читається (контраст від 4.5)
const COLORS = [
  '#C2413B',
  '#B4531A',
  '#846511',
  '#4B7A2B',
  '#1F7A5C',
  '#1B7486',
  '#2F6BB3',
  '#5B5BC7',
  '#8A4BB5',
  '#B03A78',
]

/** Колір гравця без аватарки: випадковий на вигляд, але завжди той самий для імені. */
export function avatarColor(username = '') {
  let hash = 0
  for (const char of username) hash = (hash * 31 + char.codePointAt(0)) >>> 0
  return COLORS[((hash ^ (hash >>> 7)) >>> 0) % COLORS.length]
}
