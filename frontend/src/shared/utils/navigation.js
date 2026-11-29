/**
 * Єдина навігація розділами з навбару.
 */
export function goSection(id, navigate) {
  switch (id) {
    case 'home':
      navigate('/app')
      break
    case 'worlds':
      navigate('/app/worlds')
      break
    case 'friends':
      navigate('/app/friends')
      break
    case 'search':
      navigate('/app/search')
      break
    default:
      break
  }
}
