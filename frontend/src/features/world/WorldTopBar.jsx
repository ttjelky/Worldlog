import { Button, IconButton, Tooltip } from '@mui/material'
import { ArrowBack as ArrowBackIcon, CheckRounded as CheckRoundedIcon, RestartAlt as RestartAltIcon, SettingsOutlined as SettingsOutlinedIcon, ShareOutlined as ShareOutlinedIcon } from '../../shared/components/PixelIcon/icons'
import styles from './WorldDetail.module.css'

export default function WorldTopBar({
  userRole,
  editMode,
  onBack,
  onShare,
  onResetLayout,
  onOpenSettings,
  onToggleEditMode,
}) {
  if (editMode) {
    return (
      <div className={styles.topBar}>
        <div className={styles.topActions}>
          <Button
            className={styles.topEditPillBtn}
            onClick={onResetLayout}
            startIcon={<RestartAltIcon fontSize="small" />}
          >
            Скинути
          </Button>
          <Button
            className={styles.topEditDoneBtn}
            onClick={onToggleEditMode}
            startIcon={<CheckRoundedIcon fontSize="small" />}
          >
            Готово
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.topBar}>
      <Button className={styles.topBackBtn} onClick={onBack}>
        <ArrowBackIcon fontSize="small" />
        Назад
      </Button>
      <div className={styles.topActions}>
        <Tooltip title="Поділитися">
          <IconButton
            className={styles.topIconBtn}
            onClick={onShare}
            aria-label="Поділитися"
          >
            <ShareOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        {userRole === 'owner' && (
          <Tooltip title="Налаштування світу">
            <IconButton
              className={styles.topIconBtn}
              onClick={onOpenSettings}
              aria-label="Налаштування світу"
            >
              <SettingsOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </div>
    </div>
  )
}
