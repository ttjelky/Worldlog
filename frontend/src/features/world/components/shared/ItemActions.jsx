import { useState } from 'react'
import { IconButton, Menu, MenuItem, Tooltip, useMediaQuery } from '@mui/material'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { MoreHoriz as MoreHorizIcon } from '../../../../shared/components/PixelIcon/icons'
import styles from './window.module.css'

// Дія: { label, icon, onClick, danger, disabled }

export function MoreMenu({ actions, label = 'Ще дії', className }) {
  const [anchor, setAnchor] = useState(null)
  if (!actions.length) return null
  return (
    <>
      <button
        type="button"
        className={className || `${styles.quiet} ${styles.iconBtn}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => {
          e.stopPropagation()
          setAnchor(e.currentTarget)
        }}
      >
        <MoreHorizIcon fontSize="small" />
      </button>
      <Menu
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        onClick={(e) => e.stopPropagation()}
        slotProps={{ paper: { className: styles.menuPaper } }}
      >
        {actions.map(({ label: text, icon, onClick, danger, disabled }) => (
          <MenuItem
            key={text}
            disabled={disabled}
            className={`${styles.menuItem} ${danger ? styles.menuDanger : ''}`}
            onClick={() => {
              setAnchor(null)
              onClick()
            }}
          >
            {icon}
            {text}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

// Дії рядка на дошці: з мишею — іконки при наведенні, на дотик — «⋯».
// Предок рядка має атрибут data-row.
export function RowActions({ actions, className = '' }) {
  const touch = useMediaQuery('(hover: none)')
  if (!actions.length) return null
  return (
    // Промах повз іконку не має спрацьовувати як клік по рядку
    <div className={`${styles.actions} ${className}`} onClick={(e) => e.stopPropagation()}>
      {touch ? (
        <MoreMenu actions={actions} className={`${styles.quiet} ${styles.iconBtn}`} />
      ) : (
        actions.map(({ label, icon, onClick, disabled }) => (
          <Tooltip key={label} title={label} describeChild>
            <span>
              <IconButton
                size="small"
                aria-label={label}
                disabled={disabled}
                onClick={(e) => {
                  e.stopPropagation()
                  onClick()
                }}
              >
                {icon}
              </IconButton>
            </span>
          </Tooltip>
        ))
      )}
    </div>
  )
}

// Низ відкритого елемента: головна дія підписана, рідкісні — у меню
export function ItemFooter({ onEdit, children, menu = [] }) {
  if (!onEdit && !children && !menu.length) return null
  return (
    <div className={styles.foot}>
      {onEdit && (
        <button type="button" className={styles.primary} onClick={onEdit}>
          <EditOutlinedIcon fontSize="small" />
          Редагувати
        </button>
      )}
      {children}
      <span className={styles.footSpacer} />
      <MoreMenu actions={menu} />
    </div>
  )
}
