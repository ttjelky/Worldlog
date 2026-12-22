export const playerStatus = {
  alive: ['#8FE3A0', 'Живий'],
  dead: ['#FF8A80', 'Загинув'],
  missing: ['#FFE29A', 'Зник'],
}

export const entityTypes = {
  player: 'Гравець',
  npc: 'NPC',
}

export const ROLE_NOTE_MAX = 500

export const empty = {
  nickname: '',
  entity_type: 'player',
  minecraft_username: '',
  role_note: '',
  bio: '',
  faction: '',
  home_location: '',
  status: 'alive',
  avatar: null,
  clearAvatar: false,
}

export const cleanName = (value) => (value || '').replace(/\s*\n+\s*/g, ' ').trim()

export function getPlayerAvatarSrc(player) {
  if (player?.avatar) return player.avatar
  const mc = (player?.minecraft_username || '').trim()
  if (mc) return `https://mc-heads.net/avatar/${encodeURIComponent(mc)}/64`
  return null
}

export const roleTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'var(--card-muted)',
}

export const fieldInputStyle = {
  width: '100%',
  padding: '8px 12px',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-tile)',
  color: 'var(--card-ink)',
  fontFamily: 'inherit',
  fontSize: '14px',
  outline: 'none',
}

export const metaChipStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '3px 10px',
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 500,
  background: 'var(--card-tile)',
  color: 'var(--card-muted)',
  border: 'none',
  fontFamily: 'inherit',
}
