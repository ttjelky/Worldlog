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
