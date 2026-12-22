import { createContext, useContext } from 'react'

export const UndoContext = createContext(null)

export function useUndo() {
  return useContext(UndoContext)
}
