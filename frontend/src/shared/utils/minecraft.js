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

export function formatTpCommand(x, y, z, target = '@p') {
  return `/tp ${target} ${Math.round(Number(x))} ${Math.round(Number(y))} ${Math.round(Number(z))}`
}
