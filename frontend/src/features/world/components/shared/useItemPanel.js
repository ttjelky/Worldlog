import { useMemo, useState } from 'react'
import { useExpandableCard } from './expandableCardContext'

/**
 * Стан «що зараз відкрито» в розділі: перегляд елемента, його редагування
 * чи форма нового. Один для дошки (окреме вікно) і вікна розділу (права половина).
 *
 * empty  — порожня форма, toForm(item) — форма з наявного елемента.
 */
export function useItemPanel({ empty, toForm }) {
  const { payload, guard } = useExpandableCard()
  const [viewId, setViewId] = useState(payload?.selected ?? null)
  // { id, initial, direct }; direct — редагувати почали з рядка, без перегляду
  const [editor, setEditor] = useState(() =>
    payload?.editItem ? { id: payload.editItem.id, initial: toForm(payload.editItem) } : null,
  )

  return useMemo(
    () => ({
      viewId,
      editor,
      view: (id) => {
        setEditor(null)
        setViewId(id)
      },
      edit: (item, { direct = false } = {}) => {
        setViewId(item.id)
        setEditor({ id: item.id, initial: toForm(item), direct })
      },
      create: (preset) =>
        guard(() => setEditor({ id: null, initial: { ...empty, ...preset }, direct: true })),
      stopEditing: () => setEditor(null),
      reset: () => {
        setEditor(null)
        setViewId(null)
      },
    }),
    [viewId, editor, guard, empty, toForm],
  )
}
