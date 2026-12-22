import { useEffect } from 'react'

export function useWikiKeyboardNav({
  tab,
  isEditing,
  creating,
  editingPage,
  activePage,
  onPrev,
  onNext,
  discardCreate,
  discardEdit,
  goBackFromArticle,
}) {
  // Клавіатурна навігація: ArrowLeft / ArrowRight та Escape
  useEffect(() => {
    if (tab !== 'pages') return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (creating) {
          discardCreate()
        } else if (editingPage) {
          discardEdit()
        } else if (activePage) {
          goBackFromArticle()
        }
        return
      }
      if (isEditing || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
      const tag = document.activeElement?.tagName
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable
      ) {
        return
      }
      if (e.key === 'ArrowLeft' && onPrev) {
        onPrev()
      } else if (e.key === 'ArrowRight' && onNext) {
        onNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    tab,
    isEditing,
    creating,
    editingPage,
    activePage,
    onPrev,
    onNext,
    discardCreate,
    discardEdit,
    goBackFromArticle,
  ])
}
