import { useEffect } from 'react'
import { IconButton, Tooltip } from '@mui/material'
import { Add as AddIcon, OpenInFull as OpenInFullIcon } from '../../../../shared/components/PixelIcon/icons'
import { useExpandableCard } from './ExpandableCard'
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
 * Компактна кругла кнопка «+» для створення нового запису в шапці секції.
 */
export function SectionAddButton({ label, onClick }) {
  return (
    <Tooltip title={label}>
      <IconButton
        className={sharedStyles.addIconBtn}
        aria-label={label}
        onClick={onClick}
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  )
}

/**
 * Вбудована кнопка розгортання картки в шапці секції (замість плаваючої на куті).
 * Автоматично ховається, коли картка вже відкрита в модалці.
 */
export function SectionExpandButton() {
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
          open()
        }}
      >
        <OpenInFullIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  )
}
