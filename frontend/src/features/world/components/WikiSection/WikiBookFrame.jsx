import { useEffect, useId, useRef } from 'react'
import bookSpreadImg from '../../../../assets/wiki/minecraft-book-spread.png'
import bookCornerImg from '../../../../assets/wiki/minecraft-book-corner-next.png'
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
  onPrev = null,
  onNext = null,
  prevLabel = 'Попередня сторінка',
  nextLabel = 'Наступна сторінка',
}) {
  const baseId = useId()
  const leftScrollRef = useRef(null)
  const rightScrollRef = useRef(null)

  // Скидаємо прокрутку обох сторінок угору при кожному перегортанні
  useEffect(() => {
    if (leftScrollRef.current) leftScrollRef.current.scrollTop = 0
    if (rightScrollRef.current) rightScrollRef.current.scrollTop = 0
  }, [spreadKey, tab])

  const activeTabId = `${baseId}-tab-${tab}`
  const panelId = `${baseId}-panel`

  return (
    <div className={styles.bookSection}>
      {/* Попіксельно чітка відкрита книга Minecraft (298×180, pixelated) */}
      <div className={styles.bookCanvas}>
        <img
          src={bookSpreadImg}
          alt=""
          aria-hidden="true"
          className={styles.bookTexture}
          draggable={false}
        />

        {/* Закладки над сторінкою (поверх палітурки, вилазять з-під верхнього краю сторінки) */}
        <div className={styles.bookBookmarks} role="tablist" aria-label="Режим Вікі">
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
                className={`${styles.bookBookmark} ${
                  isActive ? styles.bookBookmarkActive : ''
                }`}
                onClick={() => onTabChange(id)}
              >
                <span className={styles.bookBookmarkLabel}>{label}</span>
                {id === 'pages' && (
                  <span className={styles.bookBookmarkCount}>{pagesCount}</span>
                )}
              </button>
            )
          })}
        </div>

        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={activeTabId}
          className={styles.bookPanelWrap}
        >
          {fullSpread ? (
            <div className={styles.bookFullOverlay}>
              <div className={styles.bookFullInner}>{fullSpread}</div>
            </div>
          ) : (
            <div className={styles.bookPagesLayer}>
              <div className={`${styles.bookPage} ${styles.bookPageLeft}`}>
                <div ref={leftScrollRef} className={styles.bookPageInner}>
                  {leftPage}
                </div>
                {leftPageNum != null && (
                  <div className={styles.pageNumber} aria-hidden="true">
                    {leftPageNum}
                  </div>
                )}
              </div>

              <div className={`${styles.bookPage} ${styles.bookPageRight}`}>
                <div ref={rightScrollRef} className={styles.bookPageInner}>
                  {rightPage}
                </div>
                {rightPageNum != null && (
                  <div className={styles.pageNumber} aria-hidden="true">
                    {rightPageNum}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Попіксельний загнутий куточок «Попередня» (десктоп) */}
        {!fullSpread && onPrev && (
          <button
            type="button"
            className={`${styles.pageCornerBtn} ${styles.pageCornerPrev}`}
            onClick={onPrev}
            aria-label={prevLabel}
            title={prevLabel}
          >
            <img
              src={bookCornerImg}
              alt=""
              aria-hidden="true"
              className={`${styles.pageCornerImg} ${styles.pageCornerImgFlipped}`}
              draggable={false}
            />
          </button>
        )}

        {/* Попіксельний загнутий куточок «Наступна» (десктоп, 1-в-1 з референсу) */}
        {!fullSpread && onNext && (
          <button
            type="button"
            className={`${styles.pageCornerBtn} ${styles.pageCornerNext}`}
            onClick={onNext}
            aria-label={nextLabel}
            title={nextLabel}
          >
            <img
              src={bookCornerImg}
              alt=""
              aria-hidden="true"
              className={styles.pageCornerImg}
              draggable={false}
            />
          </button>
        )}

        {/* Зручна мобільна навігація з підписами замість float-куточків (<= 900px) */}
        {!fullSpread && (onPrev || onNext) && (
          <div className={styles.mobilePageNav}>
            {onPrev ? (
              <button type="button" className={styles.mobileNavBtn} onClick={onPrev}>
                ← {prevLabel}
              </button>
            ) : (
              <span />
            )}
            {onNext && (
              <button type="button" className={styles.mobileNavBtn} onClick={onNext}>
                {nextLabel} →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
