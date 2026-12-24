import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartmentOutlined'
import EmojiEventsIcon from '@mui/icons-material/EmojiEventsOutlined'
import SportsMmaIcon from '@mui/icons-material/SportsMmaOutlined'
import ConstructionIcon from '@mui/icons-material/ConstructionOutlined'
import DangerousIcon from '@mui/icons-material/DangerousOutlined'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import { todayLocal } from '../../../../shared/utils/dates'

export const TITLE_MAX = 200

export const eventTypes = [
  ['battle', 'Битва'],
  ['building', 'Будівництво'],
  ['death', 'Смерть'],
  ['boss', 'Бос'],
  ['discovery', 'Відкриття'],
  ['achievement', 'Досягнення'],
  ['other', 'Інше'],
]

export const typeLabels = Object.fromEntries(eventTypes)

export const typeIcons = {
  battle: SportsMmaIcon,
  building: ConstructionIcon,
  death: LocalFireDepartmentIcon,
  boss: DangerousIcon,
  discovery: TravelExploreIcon,
  achievement: EmojiEventsIcon,
  other: MoreHorizIcon,
}

export const typeColors = {
  battle: '#e05252',
  building: '#4aa8d8',
  death: '#9a6bb8',
  boss: '#e8855a',
  discovery: '#4caf7d',
  achievement: '#e6b44d',
  other: '#9aa0a6',
}

// Стабільний рендер дат: date-only рядки парсимо як полудень,
// щоб таймзона не зсувала день
export function fmtHistoryDate(value) {
  if (!value) return ''
  const d = new Date(`${String(value).slice(0, 10)}T12:00:00`)
  return Number.isNaN(d.getTime()) ? String(value).slice(0, 10) : d.toLocaleDateString('uk-UA')
}

// Номер розділу римськими цифрами, як у книзі
export function roman(n) {
  const table = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ]
  let out = ''
  let rest = Math.max(1, Math.floor(n))
  for (const [value, numeral] of table) {
    while (rest >= value) {
      out += numeral
      rest -= value
    }
  }
  return out
}

// День і місяць для блоку дати запису
export function dayParts(dateValue) {
  const d = new Date(`${String(dateValue || '').slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d.getTime())) return { day: '•', month: '' }
  return {
    day: String(d.getDate()),
    month: d.toLocaleDateString('uk-UA', { month: 'short' }).replace(/\./g, ''),
  }
}

export function emptyEventForm(presetEpochId = '') {
  return {
    title: '',
    description: '',
    date: todayLocal(),
    event_type: 'other',
    is_important: false,
    game_day: '',
    epoch: presetEpochId,
    coord_x: '',
    coord_y: '',
    coord_z: '',
    dimension: 'overworld',
    participants: [],
  }
}

export const toForm = (h) => ({
  title: h.title,
  description: h.description || '',
  date: h.date,
  event_type: h.event_type,
  is_important: Boolean(h.is_important),
  game_day: h.game_day ?? '',
  epoch: h.epoch ?? '',
  coord_x: h.coordinates?.x ?? '',
  coord_y: h.coordinates?.y ?? '',
  coord_z: h.coordinates?.z ?? '',
  dimension: h.dimension || 'overworld',
  participants: h.participants_list || [],
})

// Координати події: або всі три цілі числа, або жодної. null — помилка.
export function eventCoords(form) {
  const raw = [form.coord_x, form.coord_y, form.coord_z].map((v) => String(v).trim())
  if (raw.every((v) => v === '')) return [null, null, null]
  if (raw.some((v) => v === '')) return null
  const nums = raw.map(Number)
  return nums.every(Number.isInteger) ? nums : null
}

/** Форма події → тіло запиту. Координати форми мають бути вже перевірені. */
export function eventPayload(form) {
  const [x, y, z] = eventCoords(form)
  return {
    title: form.title.replace(/\s+/g, ' ').trim(),
    description: form.description,
    date: form.date,
    event_type: form.event_type,
    is_important: form.is_important,
    epoch: form.epoch || null,
    game_day: form.game_day === '' ? null : Number(form.game_day),
    participants: form.participants.join(', '),
    coord_x: x,
    coord_y: y,
    coord_z: z,
    dimension: form.dimension,
  }
}
