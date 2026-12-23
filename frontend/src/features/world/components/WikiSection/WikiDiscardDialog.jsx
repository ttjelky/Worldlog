import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import sharedStyles from '../shared/section.module.css'
import wikiStyles from '../shared/wikiDialog.module.css'

/** Питає перед виходом з редактора сторінки, у якій є незбережені зміни. */
export default function WikiDiscardDialog({ open, onStay, onDiscard }) {
  return (
    <Dialog
      open={open}
      onClose={onStay}
      maxWidth="xs"
      slotProps={{
        paper: { className: `${sharedStyles.dialogPaper} ${wikiStyles.wikiDialog}` },
      }}
    >
      <DialogTitle>Відкинути зміни?</DialogTitle>
      <DialogContent>
        <p className={wikiStyles.text}>
          Сторінка має незбережені зміни. Їх не можна буде повернути.
        </p>
      </DialogContent>
      <DialogActions className={sharedStyles.dialogActions}>
        <Button autoFocus onClick={onStay} className={sharedStyles.dialogBtnCancel}>
          Залишитись
        </Button>
        <Button onClick={onDiscard} className={sharedStyles.dialogBtnSubmit}>
          Відкинути
        </Button>
      </DialogActions>
    </Dialog>
  )
}
