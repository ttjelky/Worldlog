export const playerStatus = {
  alive: ['#2F9E5A', 'Живий'],
  dead: ['#E0443E', 'Загинув'],
  missing: ['#D08A00', 'Зник'],
}

export const entityTypes = {
  player: 'Гравець',
  npc: 'NPC',
}

export const ROLE_NOTE_MAX = 500

export const cleanName = (value) => (value || '').replace(/\s*\n+\s*/g, ' ').trim()

export const toForm = (p) => ({
  entity_type: p.entity_type || 'player',
  minecraft_username: p.minecraft_username || '',
  faction: p.faction || '',
  home_location: p.home_location || '',
  status: p.status || 'alive',
})

export const playerSummary = (p) =>
  [p.entity_type === 'npc' ? entityTypes.npc : null, p.faction, p.role_note]
    .filter(Boolean)
    .join(' · ') || 'Ще без опису'

export function mcAvatarUrl(username) {
  const mc = (username || '').trim()
  return mc ? `https://mc-heads.net/avatar/${encodeURIComponent(mc)}/64` : null
}

export const getPlayerAvatarSrc = (player) =>
  player?.avatar || mcAvatarUrl(player?.minecraft_username)
