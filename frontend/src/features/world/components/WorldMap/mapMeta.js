import CastleIcon from '@mui/icons-material/CastleOutlined'
import CottageIcon from '@mui/icons-material/CottageOutlined'
import DiamondIcon from '@mui/icons-material/DiamondOutlined'
import AgricultureIcon from '@mui/icons-material/AgricultureOutlined'
import ExploreIcon from '@mui/icons-material/ExploreOutlined'
import ForestIcon from '@mui/icons-material/ForestOutlined'
import HandymanIcon from '@mui/icons-material/HandymanOutlined'
import HolidayVillageIcon from '@mui/icons-material/HolidayVillageOutlined'
import PlaceIcon from '@mui/icons-material/PlaceOutlined'
import { categoryLabel } from '../shared/locationData'

/* Кольори позначок не залежать від теми світу: база червона в кожному біомі.
   Усі тримають білу іконку з контрастом понад 4. */
const CATEGORIES = {
  farm: { Icon: AgricultureIcon, color: '#5a7a28' },
  mine: { Icon: DiamondIcon, color: '#2b7a8c' },
  town: { Icon: HolidayVillageIcon, color: '#a8552a' },
  base: { Icon: CottageIcon, color: '#b0413a' },
  structure: { Icon: CastleIcon, color: '#7b5090' },
  biome: { Icon: ForestIcon, color: '#2f7a55' },
  build: { Icon: HandymanIcon, color: '#8c611c' },
  poi: { Icon: ExploreIcon, color: '#35689c' },
  other: { Icon: PlaceIcon, color: '#6a6470' },
}
const LEGACY = { village: 'town', temple: 'build' }

export function categoryMeta(category) {
  const key = LEGACY[category] || (CATEGORIES[category] ? category : 'other')
  return { key, label: categoryLabel(key), ...CATEGORIES[key] }
}

export const shapeColors = [
  ['stone', 'Камінь', '#6a6f78'],
  ['moss', 'Мох', '#5a7a28'],
  ['sea', 'Море', '#2b7a8c'],
  ['sand', 'Пісок', '#96701f'],
  ['brick', 'Цегла', '#b0413a'],
  ['violet', 'Аметист', '#7b5090'],
]
const shapeColorMap = Object.fromEntries(shapeColors.map(([id, , color]) => [id, color]))
export const shapeColor = (id) => shapeColorMap[id] || shapeColorMap.stone

export const MAX_MAP_IMAGE_BYTES = 5 * 1024 * 1024

/* Що показувати на мапі. Вибір спільний для всіх світів цього браузера. */
export const layerOptions = [
  ['land', 'Досліджена земля', 'Чанки довкола твоїх місць'],
  ['shapes', 'Дороги й землі', null],
  ['events', 'Події', null],
  ['residents', 'Мешканці', 'Хто живе в локації'],
  ['image', 'Картинка-підкладка', null],
  ['portal', 'Місця з іншого виміру', 'Де вони були б через портал'],
]
const defaultLayers = {
  land: true,
  shapes: true,
  events: true,
  residents: true,
  image: true,
  portal: false,
  opacity: 0.85,
}
const LAYERS_KEY = 'wl_map_layers'

export function loadLayers() {
  try {
    return { ...defaultLayers, ...JSON.parse(localStorage.getItem(LAYERS_KEY)) }
  } catch {
    return defaultLayers
  }
}

export function saveLayers(layers) {
  try {
    localStorage.setItem(LAYERS_KEY, JSON.stringify(layers))
  } catch {
    // Приватний режим: шари просто не запамʼятаються
  }
}
