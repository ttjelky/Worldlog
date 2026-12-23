import { useEffect } from 'react'
import { IconButton, Tooltip } from '@mui/material'
import {
  Add as AddIcon,
  OpenInFull as OpenInFullIcon,
} from '../../../../shared/components/PixelIcon/icons'
import { useExpandableCard } from './expandableCardContext'
import sharedStyles from './section.module.css'

/**
 * Єдина M3 Expressive шапка для секцій дошки світу:
 * тональний бейдж іконки + заголовок + pill-лічильник.
 */
export default function SectionHeading({ icon, title, count }) {
  return (
    <div className={sharedStyles.sectionTitleGroup}>
      {icon && (
        <span className={sharedStyles.sectionIconBadge} aria-hidden="true">
          {icon}
        </span>
      )}
      <h3 className={sharedStyles.sectionTitle}>{title}</h3>
      {count !== undefined && count !== null && (
        <span className={sharedStyles.sectionCount}>{count}</span>
      )}
    </div>
  )
}

/**
 * Заголовок із двох вкладок: активна читається як назва розділу.
 * tabs: [[id, label, count]]
 */
export function SectionTabs({ icon, label, tabs, value, onChange }) {
  return (
    <div className={sharedStyles.sectionTitleGroup}>
      <span className={sharedStyles.sectionIconBadge} aria-hidden="true">
        {icon}
      </span>
      <div className={sharedStyles.sectionTabs} role="tablist" aria-label={label}>
        {tabs.map(([id, text, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={value === id}
            className={sharedStyles.sectionTitle}
            onClick={() => onChange(id)}
          >
            {text}
            <span className={sharedStyles.sectionCount}>{count}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Створення нового запису: на картці — кругла «+», у вікні розділу — з підписом.
 */
export function SectionAddButton({ label, onClick }) {
  const { modal } = useExpandableCard()
  if (modal) {
    return (
      <button type="button" className={sharedStyles.addBtn} aria-label={label} onClick={onClick}>
        <AddIcon sx={{ fontSize: 18 }} />
        <span>{label}</span>
      </button>
    )
  }
  return (
    <Tooltip title={label}>
      <IconButton className={sharedStyles.addIconBtn} aria-label={label} onClick={onClick}>
        <AddIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  )
}

/**
 * Вбудована кнопка розгортання картки в шапці секції (замість плаваючої на куті).
 * Автоматично ховається, коли картка вже відкрита в модалці.
 */
export function SectionExpandButton({ payload = null }) {
  const { modal, open, registerInlineExpand } = useExpandableCard()
  useEffect(() => {
    if (modal) return undefined
    return registerInlineExpand?.()
  }, [modal, registerInlineExpand])

  if (modal) return null
  return (
    <Tooltip title="Розгорнути картку">
      <IconButton
        className={sharedStyles.expandIconBtn}
        aria-label="Розгорнути картку"
        onClick={(e) => {
          e.stopPropagation()
          open(payload)
        }}
      >
        <OpenInFullIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  )
}
