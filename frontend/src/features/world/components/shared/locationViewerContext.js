import { createContext, useContext } from 'react'

export const LocationViewerContext = createContext({ openLocation: () => {} })

export function useLocationViewer() {
  return useContext(LocationViewerContext)
}
