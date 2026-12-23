const KEY = 'wl_chunk_reload'
const PAUSE = 15000

/**
 * Файл сторінки не довантажився (обрив мережі або щойно вийшла нова версія сайту):
 * один раз перезавантажуємо сторінку. Якщо сервер недоступний або це вже повторна
 * спроба, лишається екран помилки з ErrorBoundary.
 */
export async function recoverFromChunkError({
  now = Date.now(),
  storage = window.sessionStorage,
  ping = () => fetch(window.location.href, { cache: 'no-store' }),
  reload = () => window.location.reload(),
} = {}) {
  if (now - Number(storage.getItem(KEY) || 0) < PAUSE) return false
  try {
    const res = await ping()
    if (!res.ok) return false
  } catch {
    return false
  }
  storage.setItem(KEY, String(now))
  reload()
  return true
}
