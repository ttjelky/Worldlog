import { useEffect, useId, useRef, useState } from 'react'
import { Collapse, IconButton, Menu, MenuItem, Tooltip, useMediaQuery } from '@mui/material'
import AddLinkIcon from '@mui/icons-material/AddLink'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import TuneIcon from '@mui/icons-material/TuneOutlined'
import { hasMuiModalOpen } from '../../../../shared/utils/modalStack'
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

/**
 * Низ відкритого елемента. Назву й текст правлять прямо в записі, тож тут:
 * - fields — решта полів (FieldsPanel); fieldsLabel — напис на їхній кнопці.
 *            Панель виїжджає над кнопками, а запис лишається на місці
 * - onLink — додати звʼязок
 * - menu   — рідкісні дії; «⋯» стоїть поруч, щоб його не плутали з меню розділу
 */
export function ItemFooter({ fields, fieldsLabel = 'Інші поля', onLink, children, menu = [] }) {
  const [open, setOpen] = useState(false)
  const toggleRef = useRef(null)
  const panelId = useId()

  // Esc згортає панель, а не закриває все вікно
  const onEscape = (e) => {
    if (!open || e.key !== 'Escape' || e.defaultPrevented) return
    e.preventDefault()
    setOpen(false)
    toggleRef.current?.focus()
  }

  // Натиснута кнопка могла зникнути (прибраний тег) і забрати фокус із собою
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.target !== document.body || hasMuiModalOpen()) return
      e.preventDefault()
      setOpen(false)
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open])

  if (!fields && !onLink && !children && !menu.length) return null
  return (
    <div className={styles.foot} onKeyDown={onEscape}>
      {fields && (
        <Collapse in={open} unmountOnExit className={`${styles.collapse} ${styles.panelCollapse}`}>
          <div
            id={panelId}
            role="group"
            aria-label={fieldsLabel}
            data-fields=""
            className={styles.panel}
          >
            {fields}
          </div>
        </Collapse>
      )}
      {fields && (
        <button
          ref={toggleRef}
          type="button"
          className={styles.quiet}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((v) => !v)}
        >
          <TuneIcon fontSize="small" />
          {fieldsLabel}
        </button>
      )}
      {children}
      {onLink && (
        <button
          type="button"
          className={`${styles.quiet} ${styles.compact}`}
          title="Додати зв'язок"
          onClick={onLink}
        >
          <AddLinkIcon fontSize="small" />
          <span>Додати зв'язок</span>
        </button>
      )}
      <MoreMenu actions={menu} />
    </div>
  )
}
