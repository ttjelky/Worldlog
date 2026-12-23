import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import AddIcon from '@mui/icons-material/Add'
import FlagIcon from '@mui/icons-material/FlagOutlined'
import { MoreMenu } from '../shared/ItemActions'
import { fmtHistoryDate } from './historyMeta'
import styles from './HistorySection.module.css'

// Заголовок розділу в списку подій
export default function EpochHeader({
  epoch,
  isEmpty,
  showDescription,
  canEdit,
  onAddEvent,
  onEdit,
  onFinish,
  onDelete,
}) {
  if (!epoch)
    return (
      <h3 data-motion-id="epoch-none" className={styles.looseTitle}>
        Поза розділами
      </h3>
    )
  return (
    <div data-motion-id={`epoch-${epoch.id}`} className={styles.epochHeader}>
      <div className={styles.epochCopy}>
        <h3 className={styles.epochName}>{epoch.name}</h3>
        <span className={styles.epochMeta}>
          {epoch.end_date
            ? `${fmtHistoryDate(epoch.start_date)} – ${fmtHistoryDate(epoch.end_date)}`
            : `Від ${fmtHistoryDate(epoch.start_date)}`}
          {isEmpty && ', подій ще немає'}
        </span>
        {epoch.description && (
          <p
            className={`${styles.epochDesc} ${showDescription ? '' : styles.epochDescShort}`}
            title={showDescription ? undefined : epoch.description}
          >
            {epoch.description}
          </p>
        )}
      </div>
      {canEdit && (
        <MoreMenu
          className={styles.epochMenu}
          label={`Дії з розділом «${epoch.name}»`}
          actions={[
            { label: 'Додати подію сюди', icon: <AddIcon fontSize="small" />, onClick: onAddEvent },
            {
              label: 'Редагувати розділ',
              icon: <EditOutlinedIcon fontSize="small" />,
              onClick: onEdit,
            },
            ...(epoch.is_active
              ? [
                  {
                    label: 'Завершити розділ',
                    icon: <FlagIcon fontSize="small" />,
                    onClick: onFinish,
                  },
                ]
              : []),
            ...(!epoch.is_active && !epoch.events_count
              ? [
                  {
                    label: 'Видалити розділ',
                    icon: <DeleteOutlinedIcon fontSize="small" />,
                    onClick: onDelete,
                    danger: true,
                  },
                ]
              : []),
          ]}
        />
      )}
    </div>
  )
}
