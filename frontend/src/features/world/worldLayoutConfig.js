export const MIN_SLOT_WIDTH = 340

export const LOCKED_CARDS = ['info']

export const ROW_HEIGHT_PRESETS = {
  sm: { id: 'sm', label: 'S', title: 'Компактний ряд (320px)', maxHeight: 320 },
  md: { id: 'md', label: 'M', title: 'Стандартний ряд (420px)', maxHeight: 420 },
  lg: { id: 'lg', label: 'L', title: 'Високий ряд (560px)', maxHeight: 560 },
}

export const CARD_META = {
  info: { row: 0, slotClass: 'slotTypeInfo', defaultWeight: 2 },
  locations: { row: 1, slotClass: 'slotTypeLocations', defaultWeight: 2 },
  todos: { row: 1, slotClass: 'slotTypeTodos', defaultWeight: 1 },
  history: { row: 2, slotClass: 'slotTypeHistory', defaultWeight: 1 },
  notes: { row: 2, slotClass: 'slotTypeNotes', defaultWeight: 1 },
  players: { row: 2, slotClass: 'slotTypePlayers', defaultWeight: 1 },
  projects: { row: 3, slotClass: 'slotTypeProjects', defaultWeight: 1 },
}

export const DEFAULT_CARDS = [
  { id: 'info', row: 0 },
  { id: 'locations', row: 1 },
  { id: 'todos', row: 1 },
  { id: 'history', row: 2 },
  { id: 'notes', row: 2 },
  { id: 'players', row: 2 },
  { id: 'projects', row: 3 },
]

export const LAYOUT_PRESETS = {
  classic: {
    id: 'classic',
    label: 'Класика',
    cards: DEFAULT_CARDS,
    rowHeights: {},
  },
  lore: {
    id: 'lore',
    label: 'Лор і хроніка',
    cards: [
      { id: 'info', row: 0 },
      { id: 'history', row: 1 },
      { id: 'notes', row: 1 },
      { id: 'locations', row: 2 },
      { id: 'players', row: 2 },
      { id: 'projects', row: 3 },
      { id: 'todos', row: 3 },
    ],
    rowHeights: { 1: 'lg' },
  },
  tasks: {
    id: 'tasks',
    label: 'Планування',
    cards: [
      { id: 'info', row: 0 },
      { id: 'todos', row: 1 },
      { id: 'projects', row: 1 },
      { id: 'locations', row: 2 },
      { id: 'notes', row: 2 },
      { id: 'players', row: 3 },
      { id: 'history', row: 3 },
    ],
    rowHeights: { 1: 'lg' },
  },
}
