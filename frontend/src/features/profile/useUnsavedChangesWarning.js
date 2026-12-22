import { useState, useCallback, useRef } from 'react'

export function useUnsavedChangesWarning(hasChanges) {
  const [showConfirm, setShowConfirm] = useState(false)
  const pendingAction = useRef(null)

  const warn = useCallback(
    (action) => {
      if (hasChanges) {
        pendingAction.current = action
        setShowConfirm(true)
      } else {
        action()
      }
    },
    [hasChanges],
  )

  const confirm = useCallback(() => {
    setShowConfirm(false)
    pendingAction.current?.()
    pendingAction.current = null
  }, [])

  const cancel = useCallback(() => {
    setShowConfirm(false)
    pendingAction.current = null
  }, [])

  return { showConfirm, warn, confirm, cancel }
}
