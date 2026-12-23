import { Switch } from '@mui/material'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import HistoryIcon from '@mui/icons-material/HistoryOutlined'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined'
import styles from './CardsMenu.module.css'

const CARDS = [
  ['players', 'Персонажі', GroupOutlinedIcon],
  ['locations', 'Локації', PlaceOutlinedIcon],
  ['todos', 'Задачі', CheckCircleOutlineIcon],
  ['history', 'Історія', HistoryIcon],
  ['notes', 'Нотатки', StickyNote2OutlinedIcon],
  ['projects', 'Проєкти', FolderOutlinedIcon],
]

// Які картки видно на дошці світу, і вхід у режим сітки
export function CardsPanel({
  layout,
  onToggle,
  editMode = false,
  onToggleEditMode,
  onResetLayout,
}) {
  const isHidden = (id) => layout?.cards?.find((c) => c.id === id)?.hidden ?? false

  return (
    <div className={styles.panel}>
      <ul className={styles.list}>
        {CARDS.map(([id, name, Icon]) => (
          <li key={id}>
            <label className={styles.row}>
              <Icon fontSize="small" />
              <span className={styles.name}>{name}</span>
              <Switch
                className={styles.switch}
                checked={!isHidden(id)}
                onChange={() => onToggle(id)}
              />
            </label>
          </li>
        ))}
      </ul>

      <div className={styles.tools}>
        {onToggleEditMode && (
          <button
            type="button"
            className={`${styles.tool} ${styles.gridTool}`}
            onClick={onToggleEditMode}
          >
            {editMode ? 'Завершити сітку' : 'Змінити розташування'}
          </button>
        )}
        {onResetLayout && (
          <button type="button" className={styles.tool} onClick={onResetLayout}>
            Скинути
          </button>
        )}
      </div>
    </div>
  )
}
