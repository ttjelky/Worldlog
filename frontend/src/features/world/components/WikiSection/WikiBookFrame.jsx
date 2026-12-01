import { useEffect, useId, useRef } from 'react'
import styles from './WikiSection.module.css'

const BOOK_TABS = [
  { id: 'pages', label: 'Сторінки' },
  { id: 'graph', label: 'Граф' },
  { id: 'list', label: "Зв'язки" },
]

export default function WikiBookFrame({
  tab,
  onTabChange,
  pagesCount = 0,
  spreadKey = '',
  leftPage,
  rightPage,
  fullSpread = null,
  leftPageNum = 1,
  rightPageNum = 2,
}) {
  const baseId = useId()
  const leftScrollRef = useRef(null)
  const rightScrollRef = useRef(null)

  useEffect(() => {
    if (leftScrollRef.current) leftScrollRef.current.scrollTop = 0
    if (rightScrollRef.current) rightScrollRef.current.scrollTop = 0
  }, [spreadKey, tab])

  const activeTabId = `${baseId}-tab-${tab}`
  const panelId = `${baseId}-panel`

  return (
    <div className={styles.bookSection}>
      <div className={styles.bookContainer}>
        {/* Верхня панель вкладок у стилі пергаменту */}
        <div className={styles.bookHeaderBar}>
          <div className={styles.bookTabs} role="tablist" aria-label="Режим Вікі">
            {BOOK_TABS.map(({ id, label }) => {
              const isActive = tab === id
              return (
                <button
                  key={id}
                  id={`${baseId}-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={panelId}
                  className={`${styles.bookTab} ${isActive ? styles.bookTabActive : ''}`}
                  onClick={() => onTabChange(id)}
                >
                  <span>{label}</span>
                  {id === 'pages' && (
                    <span className={styles.bookTabCount}>{pagesCount}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Контент розвороту або повного поля (Граф / Зв'язки) */}
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={activeTabId}
          className={styles.bookPanel}
        >
          {fullSpread ? (
            <div className={styles.bookFullSpread}>{fullSpread}</div>
          ) : (
            <div className={styles.bookSpread}>
              <div className={`${styles.bookPage} ${styles.bookPageLeft}`}>
                <div ref={leftScrollRef} className={styles.bookPageInner}>
                  {leftPage}
                </div>
                {leftPageNum != null && (
                  <div className={styles.pageFooter}>
                    <span className={styles.pageNumber} aria-hidden="true">
                      {leftPageNum}
                    </span>
                  </div>
                )}
              </div>

              <div className={styles.bookDivider} aria-hidden="true" />

              <div className={`${styles.bookPage} ${styles.bookPageRight}`}>
                <div ref={rightScrollRef} className={styles.bookPageInner}>
                  {rightPage}
                </div>
                {rightPageNum != null && (
                  <div className={styles.pageFooter}>
                    <span className={styles.pageNumber} aria-hidden="true">
                      {rightPageNum}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
