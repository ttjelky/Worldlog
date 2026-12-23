import { useState } from 'react'
import { Popover } from '@mui/material'
import { ContentCopyRounded as ContentCopyRoundedIcon } from '../../shared/components/PixelIcon/icons'
import { formatLocalDate } from '../../shared/utils/dates'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import styles from './WorldDetail.module.css'

/** Довідкові дані світу: потрібні зрідка, тож сховані за однією кнопкою. */
export default function WorldAbout({ world }) {
  const [anchor, setAnchor] = useState(null)
  const { notify } = useFeedback()

  const copy = (value, message) =>
    navigator.clipboard
      ?.writeText(String(value))
      .then(() => notify(message))
      .catch(() => notify('Не вдалося скопіювати'))

  const rows = [
    ['Сід', world.seed, 'Сід скопійовано'],
    ['Сервер', world.server_address, 'Адресу сервера скопійовано'],
    ['Версія', world.game_version],
    ['Початок', world.start_date && formatLocalDate(world.start_date)],
    ['Власник', world.owner_username],
    ['Доступ', world.is_public ? 'Публічний' : 'Приватний'],
  ].filter(([, value]) => value)

  return (
    <>
      <button
        type="button"
        className={styles.heroBtn}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        Про світ
      </button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: { className: styles.aboutPaper, role: 'dialog', 'aria-label': 'Про світ' },
        }}
      >
        <dl className={styles.aboutList}>
          {rows.map(([label, value, copied]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {copied ? (
                  <button
                    type="button"
                    aria-label={`Скопіювати: ${label}`}
                    onClick={() => copy(value, copied)}
                  >
                    <span>{value}</span>
                    <ContentCopyRoundedIcon aria-hidden="true" />
                  </button>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
      </Popover>
    </>
  )
}
