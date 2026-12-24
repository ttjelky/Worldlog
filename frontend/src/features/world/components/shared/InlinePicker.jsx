import { useId, useState } from 'react'
import { Popover } from '@mui/material'
import CalendarTodayIcon from '@mui/icons-material/CalendarTodayOutlined'
import CheckIcon from '@mui/icons-material/Check'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import { formatLocalDate } from '../../../../shared/utils/dates'
import styles from './inlineAdd.module.css'

const shortDate = (iso) => formatLocalDate(iso, { day: 'numeric', month: 'short' })

// Кнопка-пігулка в рядку додавання, що відкриває меню з варіантами
function PickerButton({ accent, label, active, icon, text, children }) {
  const [anchor, setAnchor] = useState(null)
  const close = () => setAnchor(null)
  return (
    <>
      <button
        type="button"
        className={`${styles.picker} ${active ? styles.pickerActive : ''}`}
        aria-label={`${label}: ${text}`}
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        {icon}
        <span>{text}</span>
        <KeyboardArrowDownIcon sx={{ fontSize: 15 }} />
      </button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { className: styles.menu, style: { '--accent': accent } } }}
      >
        <div className={styles.menuList}>{children(close)}</div>
      </Popover>
    </>
  )
}

/** Вибір одного варіанта. options: [[value, label, color?]] */
export function InlineChoice({ accent, label, value, options, active, onChange }) {
  const [, text, color] = options.find(([v]) => v === value) || options[0]
  return (
    <PickerButton
      accent={accent}
      label={label}
      active={active}
      text={text}
      icon={color && <span className={styles.dot} style={{ background: color }} />}
    >
      {(close) =>
        options.map(([v, optionLabel, optionColor]) => (
          <button
            key={v}
            type="button"
            className={`${styles.menuOption} ${v === value ? styles.menuOptionActive : ''}`}
            onClick={() => {
              onChange(v)
              close()
            }}
          >
            {optionColor && <span className={styles.dot} style={{ background: optionColor }} />}
            <span>{optionLabel}</span>
            {v === value && <CheckIcon className={styles.menuCheck} />}
          </button>
        ))
      }
    </PickerButton>
  )
}

/**
 * Вибір дати. presets: [[iso, label]] — готові дні;
 * clearLabel — підпис кнопки, що прибирає дату (без нього дата обовʼязкова).
 */
export function InlineDate({
  accent,
  label,
  placeholder,
  value,
  presets,
  active,
  clearLabel,
  onChange,
}) {
  const inputId = useId()
  const preset = presets.find(([iso]) => iso === value)
  return (
    <PickerButton
      accent={accent}
      label={label}
      active={active}
      text={value ? preset?.[1] || shortDate(value) : placeholder}
      icon={<CalendarTodayIcon sx={{ fontSize: 13 }} />}
    >
      {(close) => {
        const pick = (iso) => {
          onChange(iso)
          close()
        }
        return (
          <>
            {presets.map(([iso, text]) => (
              <button
                key={iso}
                type="button"
                className={`${styles.menuOption} ${iso === value ? styles.menuOptionActive : ''}`}
                onClick={() => pick(iso)}
              >
                <span>{text}</span>
                <span className={styles.menuHint}>{shortDate(iso)}</span>
              </button>
            ))}
            <div className={styles.menuDivider} />
            <div className={styles.dateBox}>
              <label className={styles.dateLabel} htmlFor={inputId}>
                Інша дата
              </label>
              <input
                id={inputId}
                type="date"
                className={styles.dateInput}
                value={value}
                onChange={(e) => {
                  if (e.target.value) pick(e.target.value)
                }}
              />
            </div>
            {clearLabel && value && (
              <>
                <div className={styles.menuDivider} />
                <button
                  type="button"
                  className={`${styles.menuOption} ${styles.menuClear}`}
                  onClick={() => pick('')}
                >
                  {clearLabel}
                </button>
              </>
            )}
          </>
        )
      }}
    </PickerButton>
  )
}
