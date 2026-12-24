import { useState } from 'react'
import { Collapse } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import { useFieldAutosave } from './useFieldAutosave'
import styles from './window.module.css'

// Стільки полів видно одразу; якщо їх більше, спершу вибирають, яке змінити
const ALL_AT_ONCE = 2

/**
 * Поля відкритого запису над кнопками внизу вікна. Сам запис лишається на
 * місці, зміни зберігаються без кнопки.
 *
 * fields — як в EditorForm, плюс:
 *   reset  — біля поля є кнопка «Прибрати» (для дат і чисел)
 *   toggle — { pressed, onChange }: поле «так чи ні», перемикається самою кнопкою
 */
export default function FieldsPanel({ fields, payload, onPatch }) {
  useFieldAutosave(payload, onPatch)
  const [openId, setOpenId] = useState(null)
  // Поле, яке згортається, ще видно, поки воно не зникне
  const [lastId, setLastId] = useState(null)

  const renderField = (f) => (
    <div key={f.id} className={styles.panelField}>
      <span className={styles.panelLabel}>{f.heading || f.label}</span>
      <div className={styles.panelControl}>{f.render()}</div>
      {f.reset && f.filled && (
        <button
          type="button"
          className={styles.fieldRemove}
          aria-label={`Прибрати: ${f.heading || f.label}`}
          title="Прибрати"
          onClick={() => f.clear()}
        >
          <CloseIcon sx={{ fontSize: 16 }} />
        </button>
      )}
    </div>
  )

  if (fields.length <= ALL_AT_ONCE) return fields.map(renderField)

  const shown = fields.find((f) => f.id === (openId ?? lastId))
  return (
    <>
      <Collapse in={openId !== null} className={styles.collapse} unmountOnExit>
        {shown && renderField(shown)}
      </Collapse>
      <div className={styles.chips} role="group" aria-label="Поля">
        {fields.map((f) => (
          <button
            key={f.id}
            type="button"
            className={styles.chip}
            {...(f.toggle
              ? { 'aria-pressed': f.toggle.pressed }
              : { 'aria-expanded': openId === f.id })}
            onClick={() => {
              if (f.toggle) {
                f.toggle.onChange(!f.toggle.pressed)
                return
              }
              setLastId(f.id)
              setOpenId((id) => (id === f.id ? null : f.id))
            }}
          >
            {f.toggle ? f.label : f.heading || f.label}
          </button>
        ))}
      </div>
    </>
  )
}
