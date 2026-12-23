import DescriptionIcon from '@mui/icons-material/DescriptionOutlined'
import { PAGE_TYPE_ICONS, PAGE_TYPE_LABELS } from '../WikiSection/wikiSchemas'
import { entitySections, entityTypeIcons, entityTypeLabels } from '../shared/relationshipMeta'

/* Тип впізнають за іконкою, а колір лише збирає споріднені типи разом: люди, місця,
   сили, події, речі, записи. Чотирнадцять різних відтінків око не розрізнить. */
const PEOPLE = '#3f6d8c'
const PLACES = '#56753a'
const POWERS = '#7b5090'
const EVENTS = '#ad4a3a'
const THINGS = '#96651c'
const NOTES = '#7b583d'

const TYPE_COLORS = {
  character: PEOPLE,
  player: PEOPLE,
  location: PLACES,
  region: PLACES,
  faction: POWERS,
  kingdom: POWERS,
  event: EVENTS,
  war: EVENTS,
  item: THINGS,
  project: THINGS,
}

/** Сторінки вікі мають числовий id, решта елементів світу — рядок «тип:id». */
export const isWikiNode = (node) => typeof node.id === 'number'

export function typeMeta(type) {
  return {
    label: PAGE_TYPE_LABELS[type] || entityTypeLabels[type] || 'Інше',
    Icon: PAGE_TYPE_ICONS[type] || entityTypeIcons[type] || DescriptionIcon,
    color: TYPE_COLORS[type] || NOTES,
  }
}

/** Підпис кнопки, що відкриває елемент, або null, якщо відкривати нічого. */
export function openLabel(node) {
  if (isWikiNode(node)) return 'Відкрити сторінку'
  if (node.type === 'location') return 'Відкрити локацію'
  return entitySections[node.type] ? 'Показати в картці' : null
}

/** «1 звʼязок», «3 звʼязки», «12 звʼязків» */
export function linksLabel(count) {
  const tens = count % 100
  const ones = count % 10
  if (ones === 1 && tens !== 11) return `${count} звʼязок`
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return `${count} звʼязки`
  return `${count} звʼязків`
}
