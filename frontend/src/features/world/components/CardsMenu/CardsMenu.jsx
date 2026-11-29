import { Button, Dialog, DialogContent, IconButton } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import AddIcon from '@mui/icons-material/Add'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import TuneIcon from '@mui/icons-material/Tune'
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import HistoryIcon from '@mui/icons-material/History'
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined'
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined'
import HubOutlinedIcon from '@mui/icons-material/HubOutlined'
import { LAYOUT_PRESETS } from '../../useWorldLayout'
import styles from './CardsMenu.module.css'

const DEFAULT_RED = '#A63C39'
const DEFAULT_GREEN = '#247A57'

function CardPreviewStub({ icon, title, variant, count, active }) {
  return (
    <div className={styles.stubCard}>
      <div className={styles.stubHeader}>
        <span className={styles.stubIcon}>{icon}</span>
        <span className={styles.stubTitle}>{title}</span>
        {typeof count === 'number' && (
          <span className={styles.stubCount}>{count}</span>
        )}
        {active && (
          <span className={styles.stubActiveBadge}>
            <CheckRoundedIcon sx={{ fontSize: 13 }} />
            На дошці
          </span>
        )}
      </div>
      <div className={styles.stubBody}>
        {variant === 'grid' && (
          <div className={styles.stubGrid}>
            <div className={styles.stubTile} />
            <div className={styles.stubTile} />
          </div>
        )}
        {variant === 'list' && (
          <div className={styles.stubList}>
            <div className={styles.stubRow} />
            <div className={styles.stubRow} />
            <div className={styles.stubRowShort} />
          </div>
        )}
        {variant === 'graph' && (
          <div className={styles.stubGraph}>
            <span className={styles.stubNode} />
            <span className={styles.stubEdge} />
            <span className={styles.stubNode} />
            <span className={styles.stubEdge} />
            <span className={styles.stubNode} />
          </div>
        )}
        {variant === 'stats' && (
          <div className={styles.stubStats}>
            <div className={styles.stubBar} style={{ width: '78%' }} />
            <div className={styles.stubBar} style={{ width: '54%' }} />
            <div className={styles.stubBar} style={{ width: '90%' }} />
          </div>
        )}
      </div>
    </div>
  )
}

function buildCardDefs(accents) {
  const green = accents?.green || DEFAULT_GREEN
  const red = accents?.red || DEFAULT_RED

  return [
    {
      id: 'players',
      name: 'Персонажі',
      desc: 'Учасники світу з аватарами, статусом та спеціалізацією',
      accent: green,
      icon: <GroupOutlinedIcon fontSize="small" />,
      variant: 'list',
      countKey: 'players_count',
    },
    {
      id: 'locations',
      name: 'Локації',
      desc: 'Зберігай локації світу з координатами, фото та описом',
      accent: red,
      icon: <PlaceOutlinedIcon fontSize="small" />,
      variant: 'grid',
      countKey: 'locations_count',
    },
    {
      id: 'todos',
      name: 'Задачі',
      desc: 'Список завдань і календарний планер з пріоритетами та дедлайнами',
      accent: green,
      icon: <CheckCircleOutlineIcon fontSize="small" />,
      variant: 'list',
      countKey: 'todos_count',
    },
    {
      id: 'history',
      name: 'Історія',
      desc: 'Хроніка подій світу у вигляді таймлайну',
      accent: red,
      icon: <HistoryIcon fontSize="small" />,
      variant: 'list',
      countKey: 'history_count',
    },
    {
      id: 'wiki',
      name: 'World Wiki',
      desc: 'Структурована база знань для персонажів, фракцій та лору',
      accent: green,
      icon: <MenuBookOutlinedIcon fontSize="small" />,
      variant: 'list',
      countKey: 'wiki_count',
    },
    {
      id: 'notes',
      name: 'Нотатки',
      desc: 'Швидкі нотатки, стікери та чернетки з тегами',
      accent: green,
      icon: <StickyNote2OutlinedIcon fontSize="small" />,
      variant: 'grid',
      countKey: 'notes_count',
    },
    {
      id: 'projects',
      name: 'Проєкти',
      desc: 'Великі цілі з автоматичним прогресом на основі задач',
      accent: red,
      icon: <FolderOutlinedIcon fontSize="small" />,
      variant: 'stats',
      countKey: 'projects_count',
    },
    {
      id: 'bookmarks',
      name: 'Корисні посилання',
      desc: 'Збереження посилань, ресурсів та референсів світу',
      accent: red,
      icon: <BookmarkBorderIcon fontSize="small" />,
      variant: 'list',
      countKey: 'bookmarks_count',
    },
    {
      id: 'ideas',
      name: 'Ідеї',
      desc: 'Місце для ідей з голосуванням і перетворенням на проєкт',
      accent: green,
      icon: <LightbulbOutlinedIcon fontSize="small" />,
      variant: 'list',
      countKey: 'ideas_count',
    },
    {
      id: 'relationships',
      name: "Зв'язки",
      desc: 'Граф і список звʼязків між сторінками вікі та елементами світу',
      accent: green,
      icon: <HubOutlinedIcon fontSize="small" />,
      variant: 'graph',
      countKey: 'relationships_count',
    },
  ]
}

export function CardsPanel({
  world,
  layout,
  onToggle,
  editMode = false,
  onToggleEditMode,
  onApplyPreset,
  onResetLayout,
  accentRed,
  accentGreen,
  showToolbar = true,
}) {
  const cards = layout?.cards || []
  const CARD_DEFS = buildCardDefs({ red: accentRed, green: accentGreen })

  const getHidden = (id) => {
    const card = cards.find((c) => c.id === id)
    return card?.hidden ?? false
  }

  return (
    <div className={styles.embeddedWrap}>
      {showToolbar && (onToggleEditMode || onResetLayout) && (
        <div className={styles.embeddedToolbar}>
          {onToggleEditMode && (
            <Button
              type="button"
              className={`${styles.gridActionBtn} ${styles.gridEditBtn} ${editMode ? styles.gridActionBtnActive : ''}`}
              startIcon={<TuneIcon fontSize="small" />}
              onClick={onToggleEditMode}
            >
              {editMode ? 'Завершити сітку' : 'Редагувати сітку'}
            </Button>
          )}
          {onResetLayout && (
            <Button
              type="button"
              className={styles.gridActionBtn}
              startIcon={<RestartAltIcon fontSize="small" />}
              onClick={onResetLayout}
            >
              Скинути
            </Button>
          )}
        </div>
      )}

      {onApplyPreset && (
        <div className={styles.presetsRow} role="group" aria-label="Пресети розкладки">
          <span className={styles.presetsLabel}>Розкладка:</span>
          {Object.values(LAYOUT_PRESETS).map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={styles.presetChip}
              onClick={() => onApplyPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <p className={styles.helperNote}>
        Приховування картки лише прибирає її з твоєї дошки — усі записи світу зберігаються.
      </p>

      <div className={styles.grid}>
        {CARD_DEFS.map((def) => {
          const hidden = getHidden(def.id)
          const count = def.countKey && typeof world?.[def.countKey] === 'number'
            ? world[def.countKey]
            : null
          return (
            <div
              key={def.id}
              className={`${styles.cell} ${hidden ? styles.cellHidden : styles.cellActive}`}
              style={{ '--accent': def.accent || accentRed }}
            >
              <div className={styles.preview}>
                <div className={styles.previewInner}>
                  <CardPreviewStub
                    icon={def.icon}
                    title={def.name}
                    variant={def.variant}
                    count={count}
                    active={!hidden}
                  />
                </div>
              </div>
              <div className={styles.cellInfo}>
                <div className={styles.cellDesc}>{def.desc}</div>
                {def.locked ? (
                  <div className={styles.cellLockedBadge}>Завжди увімкнена</div>
                ) : (
                  <button
                    type="button"
                    className={`${styles.addBtn} ${hidden ? styles.addBtnPrimary : styles.addBtnMuted}`}
                    onClick={() => onToggle(def.id)}
                  >
                    {!hidden ? (
                      <>
                        <VisibilityOffOutlinedIcon sx={{ fontSize: 16 }} />
                        Приховати
                      </>
                    ) : (
                      <>
                        <AddIcon sx={{ fontSize: 16 }} />
                        Додати картку
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function CardsMenu({
  open,
  onClose,
  world,
  layout,
  onToggle,
  editMode = false,
  onToggleEditMode,
  onApplyPreset,
  onResetLayout,
  accentRed,
  accentGreen,
  paperStyle,
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      slotProps={{
        paper: { className: styles.paper, style: paperStyle },
      }}
    >
      <div className={styles.header}>
        <h2 className={styles.title}>Сітка та картки</h2>
        <div className={styles.headerActions}>
          {onToggleEditMode && (
            <Button
              className={`${styles.gridActionBtn} ${styles.gridEditBtn} ${editMode ? styles.gridActionBtnActive : ''}`}
              startIcon={<TuneIcon fontSize="small" />}
              onClick={() => {
                onToggleEditMode()
                onClose()
              }}
            >
              {editMode ? 'Завершити сітку' : 'Редагувати сітку'}
            </Button>
          )}
          {onResetLayout && (
            <Button
              className={styles.gridActionBtn}
              startIcon={<RestartAltIcon fontSize="small" />}
              onClick={onResetLayout}
            >
              Скинути
            </Button>
          )}
          <IconButton className={styles.closeBtn} onClick={onClose} aria-label="Закрити">
            <CloseIcon />
          </IconButton>
        </div>
      </div>
      <DialogContent className={styles.content}>
        <CardsPanel
          world={world}
          layout={layout}
          onToggle={onToggle}
          editMode={editMode}
          onApplyPreset={onApplyPreset}
          accentRed={accentRed}
          accentGreen={accentGreen}
          showToolbar={false}
        />
      </DialogContent>
    </Dialog>
  )
}
