// Єдина фабрика ключів React Query для усього застосунку.
// Використовуйте замість магічних масивів рядків, щоб інвалідації завжди збігалися.

const idStr = (id) => String(id)

export const queryKeys = {
  me: () => ['me'],
  userProfile: (username) => ['userProfile', username],
  userWorlds: (username) => ['userWorlds', username || 'me'],
  userFriends: (username) => ['userFriends', username],
  userSearch: (query) => (query !== undefined ? ['userSearch', query] : ['userSearch']),

  worlds: () => ['worlds'],
  world: (worldId) => ['world', idStr(worldId)],
  worldSearch: (query) => ['worldSearch', query],
  publicWorlds: () => ['publicWorlds'],

  players: (worldId) => ['players', idStr(worldId)],
  locations: (worldId) => ['locations', idStr(worldId)],
  todos: (worldId) => ['todos', idStr(worldId)],
  history: (worldId) => ['history', idStr(worldId)],
  epochs: (worldId) => ['epochs', idStr(worldId)],
  notes: (worldId) => ['notes', idStr(worldId)],
  projects: (worldId) => ['projects', idStr(worldId)],
  bookmarks: (worldId) => ['bookmarks', idStr(worldId)],
  bookmarkChecks: (worldId) => ['bookmark-checks', idStr(worldId)],
  ideas: (worldId) => ['ideas', idStr(worldId)],
  wiki: (worldId) => ['wiki', idStr(worldId)],
  wikiGraph: (worldId) => ['wiki', idStr(worldId), 'graph'],

  relationships: (worldId, direction, sourceType, sourceId) => {
    const base = ['relationships', idStr(worldId)]
    if (!direction) return base
    return [...base, direction, sourceType, idStr(sourceId)]
  },
  worldEntities: (worldId, search) => ['world-entities', idStr(worldId), search],

  memberships: (worldId) =>
    worldId !== undefined ? ['memberships', idStr(worldId)] : ['memberships'],
  participantSearch: (worldId, query) => ['participant-search', idStr(worldId), query],
  accessRequests: (worldId) =>
    worldId !== undefined ? ['access-requests', idStr(worldId)] : ['access-requests'],
  myAccessRequests: () => ['my-access-requests'],

  friends: () => ['friends'],
  notifications: () => ['notifications'],
}
