import { AppDialog } from '../../../../shared/ui/AppDialog'
import wikiStyles from '../shared/wikiDialog.module.css'

/** Питає перед виходом з редактора сторінки, у якій є незбережені зміни. */
export default function WikiDiscardDialog({ open, onStay, onDiscard }) {
  return (
    <AppDialog
      open={open}
      onClose={onStay}
      title="Відкинути зміни?"
      cancelLabel="Залишитись"
      confirmLabel="Відкинути"
      onConfirm={onDiscard}
      focusCancel
      className={wikiStyles.wikiDialog}
    >
      <p>Сторінка має незбережені зміни. Їх не можна буде повернути.</p>
    </AppDialog>
  )
}
