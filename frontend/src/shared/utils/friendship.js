// Єдина логіка визначення дії для дружби (між поточним юзером і співрозмовником).
// Повертає: { kind: 'add' | 'cancel' | 'accept' | 'friends' | 'blocked', id?: number }
export function getFriendshipAction(friendship, currentUserId) {
  if (!friendship) return { kind: 'add' }
  const { id, status } = friendship
  if (status === 'accepted') return { kind: 'friends', id }
  if (status === 'blocked') return { kind: 'blocked', id }
  if (status === 'pending') {
    const senderId = friendship.sender ?? friendship.user_a
    if (senderId != null && senderId === currentUserId) {
      return { kind: 'cancel', id }
    }
    return { kind: 'accept', id }
  }
  return { kind: 'add' }
}
