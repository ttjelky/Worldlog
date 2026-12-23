import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  useMediaQuery,
} from '@mui/material'
import styles from './AppDialog.module.css'

/**
 * Єдиний діалог сайту: заголовок, вміст і кнопки, що плавають знизу.
 * У світі й вікі кольори приходять зі змінних --dialog-* на body або з className,
 * на решті сторінок працюють запасні кольори, а сторінка дає лише свій accent.
 *
 * onSubmit робить вміст формою, інакше головна кнопка викликає onConfirm.
 * danger — для видалення та інших дій без вороття.
 */
export function AppDialog({
  open = true,
  onClose,
  title,
  children,
  cancelLabel = 'Скасувати',
  confirmLabel,
  onConfirm,
  onSubmit,
  disabled = false,
  busy = false,
  danger = false,
  focusCancel = false,
  mobileFullScreen = false,
  accent,
  maxWidth = 'xs',
  className = '',
  style,
}) {
  const narrow = useMediaQuery('(max-width:480px)')
  // Поки триває запит, діалог не закрити повз нього
  const close = busy ? undefined : onClose

  const body = (
    <>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>{children}</DialogContent>
      <DialogActions className={styles.actions}>
        {cancelLabel && (
          <Button className={styles.cancel} onClick={close} disabled={busy} autoFocus={focusCancel}>
            {cancelLabel}
          </Button>
        )}
        {confirmLabel && (
          <Button
            type={onSubmit ? 'submit' : 'button'}
            className={`${styles.confirm} ${danger ? styles.danger : ''}`}
            onClick={onConfirm}
            disabled={disabled || busy}
          >
            {confirmLabel}
          </Button>
        )}
      </DialogActions>
    </>
  )

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth={maxWidth}
      fullWidth
      fullScreen={mobileFullScreen && narrow}
      slotProps={{
        paper: {
          className: `${styles.paper} ${className}`,
          style: { ...(accent && { '--accent': accent }), ...style },
        },
      }}
    >
      {onSubmit ? <form onSubmit={onSubmit}>{body}</form> : body}
    </Dialog>
  )
}
