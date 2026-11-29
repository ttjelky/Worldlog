import { Button } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined'
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined'
import TuneIcon from '@mui/icons-material/Tune'
import ViewListIcon from '@mui/icons-material/ViewList'
import backBtnStyles from '../../shared/styles/backButton.module.css'
import styles from './WorldDetail.module.css'

export default function WorldTopBar({
  userRole,
  editMode,
  onBack,
  onShare,
  onResetLayout,
  onOpenCardsMenu,
  onOpenEdit,
  onOpenTheme,
  onToggleEditMode,
}) {
  return (
    <div className={styles.topBar}>
      <Button className={backBtnStyles.backBtn} onClick={onBack}>
        <ArrowBackIcon fontSize="small" />
        Назад
      </Button>
      <div className={styles.topActions}>
        {editMode && (
          <Button className={styles.resetBtn} onClick={onResetLayout}>
            Скинути
          </Button>
        )}
        <Button
          className={styles.worldEditBtn}
          onClick={onShare}
          startIcon={<ShareOutlinedIcon />}
        >
          Поділитися
        </Button>
        <Button
          className={styles.worldEditBtn}
          onClick={onOpenCardsMenu}
          startIcon={<ViewListIcon />}
        >
          Картки
        </Button>
        {userRole === 'owner' && (
          <Button
            className={styles.worldEditBtn}
            onClick={onOpenEdit}
            startIcon={<EditOutlinedIcon />}
          >
            Світ
          </Button>
        )}
        {userRole === 'owner' && (
          <Button
            className={styles.worldEditBtn}
            onClick={onOpenTheme}
            startIcon={<PaletteOutlinedIcon />}
          >
            Тема
          </Button>
        )}
        <Button
          className={`${styles.editBtn} ${styles.gridToggleBtn} ${editMode ? styles.editBtnActive : ''}`}
          onClick={onToggleEditMode}
          startIcon={<TuneIcon />}
        >
          {editMode ? 'Готово' : 'Сітка'}
        </Button>
      </div>
    </div>
  )
}
