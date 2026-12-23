// Останній відкритий світ користувача: з нього починається сторінка світів.
const key = (userId) => `wl_last_world_${userId}`

export function getLastWorldId(userId) {
  try {
    return localStorage.getItem(key(userId))
  } catch {
    return null
  }
}

export function rememberLastWorld(userId, worldId) {
  try {
    localStorage.setItem(key(userId), String(worldId))
  } catch {
    // без сховища просто показуємо найновіший світ
  }
}
