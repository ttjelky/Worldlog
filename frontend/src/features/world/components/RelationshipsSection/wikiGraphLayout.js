export const layoutKeyFor = (worldId) => `worldlog:graph-layout:${worldId}`

export function loadPositions(worldId) {
  try {
    const raw = localStorage.getItem(layoutKeyFor(worldId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function savePositions(worldId, simNodes) {
  try {
    const map = {}
    simNodes.forEach((nd) => {
      if (Number.isFinite(nd.x) && Number.isFinite(nd.y)) {
        map[String(nd.id)] = { x: Math.round(nd.x), y: Math.round(nd.y) }
      }
    })
    localStorage.setItem(layoutKeyFor(worldId), JSON.stringify(map))
  } catch {
    // ігноруємо помилки localStorage
  }
}

export function clearPositions(worldId) {
  try {
    localStorage.removeItem(layoutKeyFor(worldId))
  } catch {
    // ігноруємо помилки localStorage
  }
}
