// Спільний стек відкритих модалок та лічильник блокування скролу body.
// Гарантує, що Escape закриває лише верхню модалку, а закриття вкладеної
// не розблоковує скрол і не перезаписує overflow, доки відкрита зовнішня.

let openModalCount = 0
const modalStack = []

export function lockBody() {
  openModalCount += 1
  if (typeof document !== 'undefined') {
    document.body.style.overflow = 'hidden'
  }
}

export function unlockBody() {
  openModalCount = Math.max(0, openModalCount - 1)
  if (openModalCount === 0 && typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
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
