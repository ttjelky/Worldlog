import { Dialog, DialogContent, IconButton } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import AddIcon from '@mui/icons-material/Add'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import HistoryIcon from '@mui/icons-material/History'
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined'
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import HubOutlinedIcon from '@mui/icons-material/HubOutlined'
import styles from './CardsMenu.module.css'

const DEFAULT_RED = '#A63C39'
const DEFAULT_GREEN = '#247A57'

function CardPreviewStub({ icon, title, variant }) {
  return (
    <div className={styles.stubCard}>
      <div className={styles.stubHeader}>
        <span className={styles.stubIcon}>{icon}</span>
        <span className={styles.stubTitle}>{title}</span>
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
      name: 'Гравці',
      desc: 'Список гравців світу з аватарами та ролями',
      accent: green,
      icon: <GroupOutlinedIcon fontSize="small" />,
      variant: 'list',
    },
    {
      id: 'locations',
      name: 'Локації',
      desc: 'Зберігай локації світу з координатами, фото та описом',
      accent: red,
      icon: <PlaceOutlinedIcon fontSize="small" />,
      variant: 'grid',
    },
    {
      id: 'todos',
      name: 'Todo-лист',
      desc: 'Завдання та плани з пріоритетами та статусом виконання',
      accent: green,
      icon: <CheckCircleOutlineIcon fontSize="small" />,
      variant: 'list',
    },
    {
      id: 'history',
      name: 'Історія',
      desc: 'Хроніка подій світу у вигляді таймлайну',
      accent: red,
      icon: <HistoryIcon fontSize="small" />,
      variant: 'list',
    },
    {
      id: 'wiki',
      name: 'World Wiki',
      desc: 'Повноцінна вікі-система для персонажів, фракцій та лора',
      accent: green,
      icon: <MenuBookOutlinedIcon fontSize="small" />,
      variant: 'list',
    },
    {
      id: 'notes',
      name: 'Нотатки',
      desc: 'Прості нотатки та ідеї з тегами',
      accent: green,
      icon: <StickyNote2OutlinedIcon fontSize="small" />,
      variant: 'grid',
    },
    {
      id: 'projects',
      name: 'Проєкти',
      desc: 'Великі цілі з автоматичним прогресом на основі задач',
      accent: red,
      icon: <FolderOutlinedIcon fontSize="small" />,
      variant: 'stats',
    },
    {
      id: 'planner',
      name: 'Планер',
      desc: 'Планування майбутніх подій за датами',
      accent: green,
      icon: <CalendarMonthOutlinedIcon fontSize="small" />,
      variant: 'grid',
    },
    {
      id: 'bookmarks',
      name: 'Закладки',
      desc: 'Збереження корисних посилань та референсів',
      accent: red,
      icon: <BookmarkBorderIcon fontSize="small" />,
      variant: 'list',
    },
    {
      id: 'ideas',
      name: 'Ідеї',
      desc: 'Місце для ідей з можливістю перетворити на проєкт',
      accent: green,
      icon: <LightbulbOutlinedIcon fontSize="small" />,
      variant: 'list',
    },
    {
      id: 'progress',
      name: 'Прогрес',
      desc: 'Статистика твого WorldLog: кількість локацій, Wiki-сторінок, задач тощо',
      accent: green,
      icon: <InsightsOutlinedIcon fontSize="small" />,
      variant: 'stats',
    },
    {
      id: 'relationships',
      name: "Зв'язки",
      desc: 'Граф звʼязків між сторінками вікі та елементами світу',
      accent: green,
      icon: <HubOutlinedIcon fontSize="small" />,
      variant: 'graph',
    },
  ]
}

export default function CardsMenu({ open, onClose, layout, onToggle, accentRed, accentGreen, paperStyle }) {
  const { cards } = layout
  const CARD_DEFS = buildCardDefs({ red: accentRed, green: accentGreen })

  const getHidden = (id) => {
    const card = cards.find((c) => c.id === id)
    return card?.hidden ?? false
  }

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
        <h2 className={styles.title}>Картки</h2>
        <IconButton className={styles.closeBtn} onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </div>
      <DialogContent className={styles.content}>
        <div className={styles.grid}>
          {[...CARD_DEFS]
            .sort((a, b) => {
              const aHidden = getHidden(a.id)
              const bHidden = getHidden(b.id)
              return aHidden === bHidden ? 0 : aHidden ? -1 : 1
            })
            .map((def) => {
              const hidden = getHidden(def.id)
              return (
                <div key={def.id} className={styles.cell + (!hidden ? ' ' + styles.cellAdded : '')}>
                  <div className={styles.preview} style={{ '--accent': def.accent || accentRed }}>
                    <div className={styles.previewInner}>
                      <CardPreviewStub icon={def.icon} title={def.name} variant={def.variant} />
                    </div>
                  </div>
                  <div className={styles.cellInfo}>
                    <div className={styles.cellDesc}>{def.desc}</div>
                    {def.locked ? (
                      <div className={styles.cellLockedBadge}>Завжди увімкнена</div>
                    ) : (
                      <button
                        className={styles.addBtn + (!hidden ? ' ' + styles.addBtnActive : '')}
                        onClick={() => onToggle(def.id)}
                      >
                        {!hidden ? (
                          'Прибрати картку'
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
      </DialogContent>
    </Dialog>
  )
}
