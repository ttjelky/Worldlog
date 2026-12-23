import controls from './controls.module.css'

/** Дії поруч із гравцем залежно від стану дружби (див. getFriendshipAction). */
export function FriendshipActions({ action, busy, onAdd, onCancel, onAccept }) {
  const button = (label, onClick, className) => (
    <button type="button" className={className} onClick={onClick} disabled={busy}>
      {label}
    </button>
  )
  if (action.kind === 'add') return button('Додати', onAdd, controls.primary)
  if (action.kind === 'cancel') {
    return button('Скасувати запит', () => onCancel(action.id), controls.quiet)
  }
  if (action.kind === 'accept') {
    return button('Прийняти', () => onAccept(action.id), controls.primary)
  }
  return null
}
