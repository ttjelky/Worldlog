import { createContext, useContext } from 'react'

export const FeedbackContext = createContext({ notify: () => {} })

export const useFeedback = () => useContext(FeedbackContext)
