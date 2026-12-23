import { Fragment, useRef } from 'react'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { ItemWindow } from './ExpandableCard'
import SplitView from './SplitView'
import { useExpandableCard } from './expandableCardContext'
import cardStyles from './section.module.css'
import styles from './window.module.css'

/**
 * Елементи розділу. На дошці — рядки, що відкриваються окремим вікном;
 * у вікні розділу — список ліворуч і вибраний елемент праворуч.
 *
 * - panel                            — стан з useItemPanel
 * - groups                           — [{ key, header, items }]: список вікна
 *                                      з підзаголовками (розділи історії)
 * - renderRow(item, { open, edit })  — рядок на дошці
 * - renderListRow(item, { selected, onSelect }) — рядок у вікні розділу
 * - renderDetails(item, { onEdit, close })
 * - renderEditor(item | null, { key, initial, isNew, onCancel, onDone })
 *                                      onDone(id) — після збереження
 */
export default function ItemsView({
  panel,
  items,
  groups = null,
  renderRow,
  renderListRow,
  renderDetails,
  renderEditor,
  listClassName = '',
  emptyText,
  windowLabel,
}) {
  const { modal } = useExpandableCard()
  const { editor, viewId } = panel
  const lastViewedRef = useRef(null)
  const viewed = items.find((item) => item.id === viewId) || null
  if (viewed) lastViewedRef.current = viewed
  const boardRef = useRef(null)
  useListMotion(boardRef)

  const editorFor = (item, callbacks) =>
    renderEditor(item, {
      key: `editor-${editor.id ?? 'new'}`,
      initial: editor.initial,
      isNew: editor.id === null,
      ...callbacks,
    })

  if (modal) {
    const shown = viewed || items[0] || null
    const detail = editor
      ? editorFor(viewed, {
          onCancel: panel.stopEditing,
          onDone: (id) => panel.view(id ?? editor.id),
        })
      : shown &&
        renderDetails(shown, { onEdit: () => panel.edit(shown), close: () => panel.view(null) })
    const listRow = (item) =>
      renderListRow(item, {
        motionId: item.id,
        selected: editor ? editor.id === item.id : shown?.id === item.id,
        onSelect: () => panel.view(item.id),
      })
    const sections = groups || [{ key: 'all', items }]
    return (
      <SplitView
        picked={Boolean(editor || viewed)}
        onBack={panel.reset}
        emptyText={emptyText}
        list={
          <>
            {sections.map((group) => (
              <Fragment key={group.key}>
                {group.header}
                {group.items.map(listRow)}
              </Fragment>
            ))}
            {items.length === 0 && <p className={cardStyles.emptyMsg}>{emptyText}</p>}
          </>
        }
        detail={detail && <div key={editor ? 'editor' : `view-${shown.id}`}>{detail}</div>}
      />
    )
  }

  // Щойно видалений елемент ще видно, поки його вікно згасає
  const item = viewed || lastViewedRef.current
  const windowOpen = Boolean(editor) || viewId !== null

  return (
    <>
      <div ref={boardRef} className={`${cardStyles.body} ${styles.boardList} ${listClassName}`}>
        {items.map((it) =>
          renderRow(it, {
            open: () => panel.view(it.id),
            edit: () => panel.edit(it, { direct: true }),
          }),
        )}
        {items.length === 0 && <p className={cardStyles.emptyMsg}>{emptyText}</p>}
      </div>
      {windowOpen && (
        <ItemWindow ariaLabel={windowLabel} onClose={panel.reset}>
          {({ close }) =>
            editor
              ? editorFor(viewed, {
                  onCancel: editor.direct ? close : panel.stopEditing,
                  onDone: editor.direct ? close : panel.stopEditing,
                })
              : item && renderDetails(item, { onEdit: () => panel.edit(item), close })
          }
        </ItemWindow>
      )}
    </>
  )
}

// Рядок на дошці: клік по ньому відкриває елемент, дії всередині — RowActions
export function BoardRow({ label, onOpen, className = '', children, ...rest }) {
  return (
    <div
      data-row=""
      role="group"
      aria-label={label}
      tabIndex={0}
      className={`${styles.boardRow} ${className}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        onOpen()
      }}
      {...rest}
    >
      {children}
    </div>
  )
}
