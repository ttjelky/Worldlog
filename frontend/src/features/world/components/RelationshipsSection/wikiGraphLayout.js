const layoutKeyFor = (worldId) => `worldlog:graph-layout:${worldId}`

/** Розташування, яке людина склала сама. Живе в браузері: { [id вузла]: { x, y } } */
export function loadPositions(worldId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(layoutKeyFor(worldId)))
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function savePositions(worldId, positions) {
  try {
    const map = {}
    positions.forEach(({ x, y }, id) => {
      if (Number.isFinite(x) && Number.isFinite(y)) {
        map[String(id)] = { x: Math.round(x), y: Math.round(y) }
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
