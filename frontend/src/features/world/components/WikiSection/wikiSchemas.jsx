import PlaceIcon from '@mui/icons-material/Place'
import PersonIcon from '@mui/icons-material/Person'
import GroupsIcon from '@mui/icons-material/Groups'
import AccountBalanceIcon from '@mui/icons-material/AccountBalance'
import PublicIcon from '@mui/icons-material/Public'
import ExtensionIcon from '@mui/icons-material/Extension'
import EventIcon from '@mui/icons-material/Event'
import SecurityIcon from '@mui/icons-material/Security'
import DescriptionIcon from '@mui/icons-material/Description'
import LocationBadgeText from '../shared/LocationBadgeText'
import styles from './WikiSection.module.css'

export const PAGE_TYPES = [
  ['location', 'Локація', PlaceIcon],
  ['character', 'Персонаж', PersonIcon],
  ['faction', 'Фракція', GroupsIcon],
  ['kingdom', 'Королівство', AccountBalanceIcon],
  ['region', 'Регіон', PublicIcon],
  ['item', 'Предмет', ExtensionIcon],
  ['event', 'Подія', EventIcon],
  ['war', 'Війна', SecurityIcon],
  ['custom', 'Інше', DescriptionIcon],
]

export const PAGE_TYPE_LABELS = Object.fromEntries(PAGE_TYPES.map(([v, l]) => [v, l]))
export const PAGE_TYPE_ICONS = Object.fromEntries(PAGE_TYPES.map(([v, , I]) => [v, I]))

export function WikiTypeIcon({ type, fontSize = 20 }) {
  const Icon = PAGE_TYPE_ICONS[type] || DescriptionIcon
  return <Icon sx={{ fontSize }} aria-hidden="true" />
}

const DANGER_OPTIONS = {
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
  deadly: 'Смертельний',
}

export const INFOBOX_SCHEMAS = {
  character: [
    { key: 'race', label: 'Раса' },
    { key: 'status', label: 'Статус', options: { alive: 'Живий', dead: 'Загинув', missing: 'Зниклий' } },
    { key: 'faction', label: 'Фракція' },
    { key: 'role', label: 'Роль' },
    { key: 'home', label: 'Локація проживання' },
  ],
  location: [
    { key: 'region', label: 'Регіон' },
    {
      key: 'type',
      label: 'Тип',
      options: { city: 'Місто', village: 'Поселення', dungeon: 'Підземелля', biome: 'Біом', base: 'База', other: 'Інше' },
    },
    { key: 'danger', label: 'Рівень небезпеки', options: DANGER_OPTIONS },
    { key: 'population', label: 'Населення' },
    { key: 'status', label: 'Стан', options: { active: 'Активна', abandoned: 'Занедбана', under_construction: 'Будується' } },
  ],
  faction: [
    { key: 'leader', label: 'Лідер' },
    { key: 'allies', label: 'Союзники' },
    { key: 'enemies', label: 'Вороги' },
  ],
  kingdom: [
    { key: 'ruler', label: 'Правитель' },
    { key: 'capital', label: 'Столиця' },
  ],
  region: [
    { key: 'biome', label: 'Біом' },
    { key: 'danger', label: 'Рівень небезпеки', options: DANGER_OPTIONS },
    { key: 'points', label: 'Визначні місця' },
  ],
  item: [
    { key: 'type', label: 'Тип предмета' },
    { key: 'owner', label: 'Власник' },
    { key: 'rarity', label: 'Рідкість' },
  ],
  event: [
    { key: 'participants', label: 'Учасники' },
    { key: 'outcome', label: 'Результат' },
  ],
  war: [
    { key: 'parties', label: 'Сторони' },
    { key: 'status', label: 'Статус', options: { ongoing: 'Активна війна', finished: 'Завершена' } },
    { key: 'outcome', label: 'Результат' },
  ],
  custom: [],
}

export const STATUS_OPTIONS = {
  alive: 'Живий',
  dead: 'Загинув',
  missing: 'Зниклий',
  active: 'Активна',
  abandoned: 'Занедбана',
  under_construction: 'Будується',
  ongoing: 'Активна війна',
  finished: 'Завершена',
}

export const STATUS_COLORS = {
  alive: '#8FE3A0',
  dead: '#FF8A80',
  missing: '#FFE29A',
  active: '#8FE3A0',
  abandoned: '#B0B0B0',
  under_construction: '#FFB199',
  ongoing: '#FF8A80',
  finished: '#8FE3A0',
}

export const SORT_OPTIONS = [
  { value: 'updated', label: 'Спочатку оновлені' },
  { value: 'alpha', label: 'За назвою' },
  { value: 'created', label: 'Спочатку нові' },
]

export const emptyWikiForm = {
  title: '',
  page_type: 'location',
  emoji: '',
  infobox: {},
  tags: '',
  world_date: '',
  content: '',
}

export const cleanWikiTitle = (value) => value.replace(/\s*\n+\s*/g, ' ').trim()

const SNIPPET_MAX = 300

// Обрізка сніпета: не ріжемо всередині [[посилання]] і посеред слова.
export function snippetOf(text) {
  if (!text || text.length <= SNIPPET_MAX) return text
  let cut = text.slice(0, SNIPPET_MAX)
  const openIdx = cut.lastIndexOf('[[')
  const closeIdx = cut.lastIndexOf(']]')
  if (openIdx > closeIdx) cut = cut.slice(0, openIdx)
  cut = cut.replace(/\s+\S*$/, '')
  return `${cut.trimEnd()}…`
}

export const WIKI_LINK_RE = /\[\[(?:wiki:)?([^\]|]+)(?:\|([^\]]+))?\]\]/g

export function extractTitles(text) {
  if (!text) return []
  const out = []
  const re = new RegExp(WIKI_LINK_RE.source, 'g')
  let m
  while ((m = re.exec(text))) out.push(m[1].trim())
  return out
}

export function formatWikiDate(value) {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('uk-UA')
}

export function renderWikiContent(text, titleIndex, onOpen, onCreateMissing, locCtx) {
  if (!text) return null
  const lines = text.split('\n')
  return lines.map((line, i) => {
    const parts = line.split(/(\[\[(?:wiki:)?[^\]]+\]\])/g)
    return (
      <span key={i}>
        {parts.map((part, j) => {
          const m = part.match(/^\[\[(?:wiki:)?([^\]|]+)(?:\|([^\]]+))?\]\]$/)
          if (m) {
            const title = m[1].trim()
            const displayLabel = (m[2] || m[1]).trim()
            const target = titleIndex.get(title.toLowerCase())
            const missing = !target && onCreateMissing
            return (
              <span
                key={j}
                className={target ? styles.pageDetailLink : styles.pageDetailLinkBroken}
                role="button"
                tabIndex={0}
                title={missing ? `Створити сторінку «${title}»` : `Відкрити «${title}»`}
                onClick={(e) => {
                  e.stopPropagation()
                  if (target) onOpen?.(target)
                  else onCreateMissing?.(title)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    if (target) onOpen?.(target)
                    else onCreateMissing?.(title)
                  }
                }}
              >
                {displayLabel}
              </span>
            )
          }
          if (locCtx?.worldId && part) {
            return (
              <LocationBadgeText
                key={j}
                text={part}
                worldId={locCtx.worldId}
                locations={locCtx.locations}
                small
              />
            )
          }
          return part
        })}
        {i < lines.length - 1 && <br />}
      </span>
    )
  })
}
