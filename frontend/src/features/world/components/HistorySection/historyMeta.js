import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment'
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents'
import SportsMmaIcon from '@mui/icons-material/SportsMma'
import ConstructionIcon from '@mui/icons-material/Construction'
import DangerousIcon from '@mui/icons-material/Dangerous'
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
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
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

export function initial(name) {
  const c = (name || '').trim()[0]
  return (c || '?').toUpperCase()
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
    participants: [],
  }
}
