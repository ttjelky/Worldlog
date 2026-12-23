import { createContext, useContext, useEffect } from 'react'

const runNow = (action) => action()

// Дозволяє вкладеному контенту знати, чи він у вікні, та керувати цим вікном
export const ExpandableCardContext = createContext({
  expanded: false,
  modal: false,
  // Те, з чим відкрили вікно: який елемент показати, яку вкладку
  payload: null,
  open: () => {},
  autoOpen: () => {},
  close: () => {},
  // Виконує дію одразу або питає про незбережені зміни
  guard: runNow,
  setDirty: () => {},
  registerInlineExpand: () => () => {},
})

export function useExpandableCard() {
  return useContext(ExpandableCardContext)
}

// Форма повідомляє вікну про незбережені зміни: закриття й перехід до іншого
// елемента спершу перепитають.
export function useUnsavedGuard(isDirty) {
  const { setDirty, guard } = useExpandableCard()
  useEffect(() => {
    setDirty(isDirty)
    return () => setDirty(false)
  }, [isDirty, setDirty])
  return guard
}
