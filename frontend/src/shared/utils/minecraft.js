/**
 * Minecraft-утиліти для координат Overworld ↔ Nether та команд телепортації.
 * У Minecraft 1 блок у Незері = 8 блоків у Звичайному світі (X та Z; Y без масштабу).
 */

export function toNetherCoords(x, y, z) {
  return {
    x: Math.floor(Number(x) / 8),
    y: Math.round(Number(y)),
    z: Math.floor(Number(z) / 8),
  }
}

export function toOverworldCoords(x, y, z) {
  return {
    x: Math.round(Number(x) * 8),
    y: Math.round(Number(y)),
    z: Math.round(Number(z) * 8),
  }
}

export function formatCoordsText(x, y, z) {
  return `${Math.round(Number(x))} ${Math.round(Number(y))} ${Math.round(Number(z))}`
}

export function formatTpCommand(x, y, z, target = '@p', dimension = 'overworld') {
  const coords = formatCoordsText(x, y, z)
  if (dimension === 'nether') {
    return `/execute in minecraft:the_nether run tp ${target} ${coords}`
  }
  if (dimension === 'end') {
    return `/execute in minecraft:the_end run tp ${target} ${coords}`
  }
  return `/tp ${target} ${coords}`
}

/**
 * Парсить координати з буфера обміну Minecraft:
 * - F3+C: `/execute in minecraft:the_nether run tp @s 120.45 64.00 -350.12 0.00 0.00`
 * - Команда: `/tp @p 120 64 -350`
 * - Звичайний текст: `120 64 -350`, `120, 64, -350`, `120 / 64 / -350`, `X: 120 Y: 64 Z: -350`
 * Повертає `{ x, y, z, dimension? }` або `null`.
 */
export function parseMinecraftCoords(raw) {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text) return null

  let dimension = null
  if (/minecraft:the_nether\b/i.test(text)) dimension = 'nether'
  else if (/minecraft:the_end\b/i.test(text)) dimension = 'end'
  else if (/minecraft:overworld\b/i.test(text)) dimension = 'overworld'

  const tpMatch = text.match(
    /\btp\s+(?:@\w+|\S+)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/i,
  )
  if (tpMatch) {
    return {
      x: Math.round(Number(tpMatch[1])),
      y: Math.round(Number(tpMatch[2])),
      z: Math.round(Number(tpMatch[3])),
      ...(dimension ? { dimension } : {}),
    }
  }

  const labeled = text.match(
    /x\s*[:=]?\s*(-?\d+(?:\.\d+)?)[\s,;/]+y\s*[:=]?\s*(-?\d+(?:\.\d+)?)[\s,;/]+z\s*[:=]?\s*(-?\d+(?:\.\d+)?)/i,
  )
  if (labeled) {
    return {
      x: Math.round(Number(labeled[1])),
      y: Math.round(Number(labeled[2])),
      z: Math.round(Number(labeled[3])),
      ...(dimension ? { dimension } : {}),
    }
  }

  const triple = text.match(
    /^\s*(-?\d+(?:\.\d+)?)[\s,;/]+(-?\d+(?:\.\d+)?)[\s,;/]+(-?\d+(?:\.\d+)?)\s*$/,
  )
  if (triple) {
    return {
      x: Math.round(Number(triple[1])),
      y: Math.round(Number(triple[2])),
      z: Math.round(Number(triple[3])),
      ...(dimension ? { dimension } : {}),
    }
  }

  return null
}
