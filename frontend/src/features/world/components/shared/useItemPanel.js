import { useMemo, useState } from 'react'
import { useExpandableCard } from './expandableCardContext'

/**
 * Стан «що зараз відкрито» в розділі: запис чи форма нового (лише локації).
 * Один для дошки (окреме вікно) і вікна розділу (права половина).
 *
 * empty — порожня форма нового запису.
 */
export function useItemPanel({ empty } = {}) {
  const { payload, guard } = useExpandableCard()
  const [viewId, setViewId] = useState(payload?.selected ?? null)
  // Запис щойно створили: курсор одразу в тексті
  const [focusText, setFocusText] = useState(false)
  const [editor, setEditor] = useState(null) // { initial } | null

  return useMemo(() => {
    const show = (id, focus) => {
      setEditor(null)
      setViewId(id)
      setFocusText(focus)
    }
    return {
      viewId,
      focusText,
      editor,
      view: (id) => show(id, false),
      openCreated: (id) => show(id, true),
      create: (preset) => guard(() => setEditor({ initial: { ...empty, ...preset } })),
      stopEditing: () => setEditor(null),
      reset: () => show(null, false),
    }
  }, [viewId, focusText, editor, guard, empty])
}
