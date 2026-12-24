import { Fragment, useRef } from 'react'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { ItemWindow } from './ExpandableCard'
import SplitView from './SplitView'
import { useExpandableCard } from './expandableCardContext'
import { TextFocusContext } from './textFocusContext'
import cardStyles from './section.module.css'
import styles from './window.module.css'

/**
 * Елементи розділу. На дошці — рядки, що відкриваються окремим вікном;
 * у вікні розділу — список ліворуч і вибраний елемент праворуч.
 *
 * - panel                            — стан з useItemPanel
 * - allItems                         — елементи без фільтрів: відкритий запис лишається
 *                                      відкритим, навіть якщо під фільтр не підходить
 * - groups                           — [{ key, header, items }]: список вікна
 *                                      з підзаголовками (розділи історії)
 * - composer                         — рядок швидкого додавання (InlineAdd), завжди перший
 * - renderRow(item, { open })        — рядок на дошці
 * - renderListRow(item, { selected, onSelect }) — рядок у вікні розділу
 * - renderDetails(item, { close })
 * - renderEditor({ initial, onCancel, onDone }) — форма нового запису, якщо самої
 *                                      назви замало; onDone(id) — після збереження
 */
export default function ItemsView({
  panel,
  items,
  allItems = items,
  groups = null,
  composer = null,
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
  const viewed = allItems.find((item) => item.id === viewId) || null
  if (viewed) lastViewedRef.current = viewed
  const boardRef = useRef(null)
  useListMotion(boardRef)

  const detailsFor = (item, callbacks) => (
    // key: чернетка назви чи тексту не має перейти в інший запис
    <TextFocusContext.Provider key={item.id} value={panel.focusText}>
      {renderDetails(item, callbacks)}
    </TextFocusContext.Provider>
  )

  if (modal) {
    const shown = viewed || items[0] || null
    const detail = editor
      ? renderEditor({
          initial: editor.initial,
          onCancel: panel.stopEditing,
          onDone: panel.view,
        })
      : shown && detailsFor(shown, { close: () => panel.view(null) })
    const listRow = (item) =>
      renderListRow(item, {
        motionId: item.id,
        selected: !editor && shown?.id === item.id,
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
            {composer}
            {sections.map((group) => (
              <Fragment key={group.key}>
                {group.header}
                {group.items.map(listRow)}
              </Fragment>
            ))}
            {items.length === 0 && <p className={cardStyles.emptyMsg}>{emptyText}</p>}
          </>
        }
        detail={
          detail && (
            <div
              key={editor ? 'editor' : `view-${shown.id}`}
              onFocus={(e) => {
                if (editor) return
                if (!e.target.isContentEditable && !e.target.closest('[data-fields]')) return
                // Правки можуть змінити порядок списку, а запис має лишитись відкритим
                if (viewId !== shown.id) panel.view(shown.id)
              }}
            >
              {detail}
            </div>
          )
        }
      />
    )
  }

  // Щойно видалений елемент ще видно, поки його вікно згасає
  const item = viewed || lastViewedRef.current
  const windowOpen = Boolean(editor) || viewId !== null

  return (
    <>
      <div ref={boardRef} className={`${cardStyles.body} ${styles.boardList} ${listClassName}`}>
        {composer}
        {items.map((it) => renderRow(it, { open: () => panel.view(it.id) }))}
        {items.length === 0 && <p className={cardStyles.emptyMsg}>{emptyText}</p>}
      </div>
      {windowOpen && (
        <ItemWindow ariaLabel={windowLabel} onClose={panel.reset}>
          {({ close }) =>
            editor
              ? renderEditor({ initial: editor.initial, onCancel: close, onDone: close })
              : item && detailsFor(item, { close })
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
