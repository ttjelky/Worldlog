import { createContext, useCallback, useContext } from 'react'
import { useExpandableCard } from './expandableCardContext'

export const LocationViewerContext = createContext({ openLocation: () => false })

/**
 * openLocation(loc) відкриває вікно локації. Те вікно, з якого переходять,
 * закривається, щоб не збирався стос, і спершу питає про незбережений текст.
 */
export function useLocationViewer() {
  const { openLocation: show } = useContext(LocationViewerContext)
  const { modal, close, guard } = useExpandableCard()
  const openLocation = useCallback(
    (loc) => {
      if (!modal) show(loc)
      else
        guard(() => {
          if (show(loc)) close()
        })
    },
    [show, modal, close, guard],
  )
  return { openLocation }
}
