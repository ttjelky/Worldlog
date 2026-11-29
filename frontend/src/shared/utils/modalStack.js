// Спільний стек відкритих модалок та ідемпотентний набір блокувань скролу body.
// Використання Set<id> гарантує, що повторний виклик lockBody(id) (напр. у React StrictMode
// або при подвійному відкритті) не створює «витоку» блокування скролу після закриття.

const bodyLocks = new Set()
let anonLockCount = 0
const modalStack = []

function syncBodyOverflow() {
  if (typeof document === 'undefined') return
  const locked = bodyLocks.size > 0 || anonLockCount > 0
  document.body.style.overflow = locked ? 'hidden' : ''
}

export function lockBody(id) {
  if (id !== undefined) {
    bodyLocks.add(id)
  } else {
    anonLockCount += 1
  }
  syncBodyOverflow()
}

export function unlockBody(id) {
  if (id !== undefined) {
    bodyLocks.delete(id)
  } else {
    anonLockCount = Math.max(0, anonLockCount - 1)
  }
  syncBodyOverflow()
}

export function pushModal(id) {
  const idx = modalStack.indexOf(id)
  if (idx !== -1) modalStack.splice(idx, 1)
  modalStack.push(id)
}

export function popModal(id) {
  const idx = modalStack.lastIndexOf(id)
  if (idx !== -1) modalStack.splice(idx, 1)
}

export function isTopModal(id) {
  return modalStack.length > 0 && modalStack[modalStack.length - 1] === id
}

export function hasMuiModalOpen() {
  if (typeof document === 'undefined') return false
  return Boolean(document.querySelector('.MuiModal-root'))
}
