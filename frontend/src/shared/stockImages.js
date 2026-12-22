// WorldLog — безкоштовні стокові картинки (Unsplash License = free commercial use)
export const STOCK_AVATARS = [
  'https://images.unsplash.com/photo-1474511320723-9a56873867b5?q=80&w=256&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1546182990-dffeafbe841d?q=80&w=256&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1437622368342-7a3d73a34c8f?q=80&w=256&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?q=80&w=256&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1484406566174-9da000fda645?q=80&w=256&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1497752531616-c3afd9760a11?q=80&w=256&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1425082661705-1834bfd09dca?q=80&w=256&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1564349683136-77e08dba1ef7?q=80&w=256&auto=format&fit=crop',
]
export const STOCK_WORLD_COVER_ITEMS = [
  { id: 'frozen-shipwreck', url: '/world-covers/frozen-shipwreck.jpg', label: 'Крижаний корабель' },
  { id: 'ancient-ruins', url: '/world-covers/ancient-ruins.jpg', label: 'Моховий ліс' },
  { id: 'deep-portal', url: '/world-covers/deep-portal.jpg', label: 'Глибинний портал' },
  { id: 'rainy-towers', url: '/world-covers/rainy-towers.jpg', label: 'Дощові рівнини' },
  { id: 'birch-forest', url: '/world-covers/birch-forest.jpg', label: 'Березовий гай' },
  { id: 'sky-temple', url: '/world-covers/sky-temple.jpg', label: 'Вежа' },
  { id: 'mangrove-swamp', url: '/world-covers/mangrove-swamp.jpg', label: 'Мангрові хащі' },
  { id: 'moonlit-lake', url: '/world-covers/moonlit-lake.jpg', label: 'Місячне озеро' },
  { id: 'sunset-swamp', url: '/world-covers/sunset-swamp.jpg', label: 'Захід над болотом' },
]
const STOCK_WORLD_COVER_MAP = Object.fromEntries(
  STOCK_WORLD_COVER_ITEMS.map((item) => [item.id, item.url]),
)
export const STOCK_WORLD_COVERS = STOCK_WORLD_COVER_ITEMS.map((item) => item.url)
export const STOCK_LOCATION_COVERS = {
  farm: ['/location-covers/trial-spawner.jpg', '/location-covers/mob-islands.jpg'],
  mine: ['/location-covers/deep-dark-entrance.jpg', '/location-covers/spider-cave.jpg'],
  town: ['/location-covers/town.jpg', '/location-covers/town-docks.jpg'],
  base: ['/location-covers/woodcutter-hideout.jpg', '/location-covers/plains-oasis.jpg'],
  structure: ['/location-covers/nether-fortress.jpg', '/location-covers/soul-construct-arena.jpg'],
  biome: ['/location-covers/mangrove-swamp.jpg', '/location-covers/flooded-caves.jpg'],
  build: ['/location-covers/mauler-arena.jpg', '/location-covers/trial-chamber-hall.jpg'],
  poi: ['/location-covers/secret-exit.jpg', '/location-covers/glowing-ravine.jpg'],
  other: ['/location-covers/plains-waterfall.jpg', '/location-covers/coastal-village.jpg'],
}
export const STOCK_LOCATION_IMAGES = Object.fromEntries(
  Object.entries(STOCK_LOCATION_COVERS).map(([key, list]) => [key, list[0]]),
)
export const STOCK_EVENT_IMAGES = {
  battle:
    'https://images.unsplash.com/photo-1475738972911-5b44ce984c42?q=80&w=800&auto=format&fit=crop',
  building:
    'https://images.unsplash.com/photo-1518780664697-55e3ad937233?q=80&w=800&auto=format&fit=crop',
  death:
    'https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?q=80&w=800&auto=format&fit=crop',
  boss: 'https://images.unsplash.com/photo-1509558567730-6c838437b06b?q=80&w=800&auto=format&fit=crop',
  discovery:
    'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?q=80&w=800&auto=format&fit=crop',
  achievement:
    'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=800&auto=format&fit=crop',
  other:
    'https://images.unsplash.com/photo-1439066615861-d1af74d74000?q=80&w=800&auto=format&fit=crop',
}
// Детермінований вибір стоку за id/рядком (щоб картки не миготіли)
export function stockFor(id, arr) {
  if (!arr?.length) return null
  let h = 0
  const s = String(id ?? '')
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return arr[h % arr.length]
}
export function stockAvatarFor(id) {
  return stockFor(id, STOCK_AVATARS)
}
export function stockCoverFor(id) {
  return stockFor(id, STOCK_WORLD_COVERS)
}
export function stockCoverByKey(key) {
  return (key && STOCK_WORLD_COVER_MAP[key]) || null
}
export function stockLocationFor(category, seed = '', dimension = 'overworld') {
  const key =
    category === 'village' ? 'town' : category === 'temple' ? 'build' : category || 'other'
  if (dimension === 'nether' && key === 'other') {
    return '/location-covers/nether-fortress.jpg'
  }
  const pool = STOCK_LOCATION_COVERS[key] || STOCK_LOCATION_COVERS.other
  if (seed === undefined || seed === null || seed === '') return pool[0]
  return stockFor(seed, pool)
}
export function getWorldCoverUrl(world, { fallback = true } = {}) {
  if (!world) return null
  if (world.cover_image_url) return world.cover_image_url
  const chosen = stockCoverByKey(world.stock_cover)
  if (chosen) return chosen
  return fallback ? stockCoverFor(world.id) : null
}
