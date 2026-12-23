import CheckIcon from '@mui/icons-material/TaskAltOutlined'
import ConstructionIcon from '@mui/icons-material/ConstructionOutlined'
import DescriptionIcon from '@mui/icons-material/DescriptionOutlined'
import EventIcon from '@mui/icons-material/EventOutlined'
import FaceIcon from '@mui/icons-material/FaceOutlined'
import LightbulbIcon from '@mui/icons-material/LightbulbOutlined'
import NoteIcon from '@mui/icons-material/StickyNote2Outlined'
import PlaceIcon from '@mui/icons-material/PlaceOutlined'

export const entityTypeLabels = {
  player: 'Гравець',
  location: 'Локація',
  wiki_page: 'Wiki-сторінка',
  project: 'Проєкт',
  todo: 'Задача',
  event: 'Подія',
  note: 'Нотатка',
  idea: 'Ідея',
}

export const entityTypeIcons = {
  player: FaceIcon,
  location: PlaceIcon,
  wiki_page: DescriptionIcon,
  project: ConstructionIcon,
  todo: CheckIcon,
  event: EventIcon,
  note: NoteIcon,
  idea: LightbulbIcon,
}

/** Картка світу, у якій живе елемент. Локація має власне вікно, ідеї картки не мають. */
export const entitySections = {
  player: 'players',
  project: 'projects',
  todo: 'todos',
  event: 'history',
  note: 'notes',
}
