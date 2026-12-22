import { createContext, useContext } from 'react'

// Дозволяє вкладеному контенту знати стан розгортання та відкрити модалку
export const ExpandableCardContext = createContext({
  expanded: false,
  open: () => {},
  autoOpen: () => {},
  modal: false,
  full: false,
  registerInlineExpand: () => () => {},
})

export function useExpandableCard() {
  return useContext(ExpandableCardContext)
}
