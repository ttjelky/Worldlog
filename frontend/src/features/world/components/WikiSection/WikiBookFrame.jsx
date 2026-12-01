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

        {/* Закладки всередині сторінок (вздовж верхнього краю аркуша) */}
        <div className={styles.bookBookmarks} role="tablist" aria-label="Режим Вікі">
          {BOOK_TABS.map(({ id, label }) => {
            const isActive = tab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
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

        {fullSpread ? (
          <div className={styles.bookFullOverlay}>
            <div className={styles.bookFullInner}>{fullSpread}</div>
          </div>
        ) : (
          <div className={styles.bookPagesLayer}>
            <div className={`${styles.bookPage} ${styles.bookPageLeft}`}>
              <div className={styles.bookPageInner}>{leftPage}</div>
              {leftPageNum != null && (
                <div className={styles.pageNumber} aria-hidden="true">
                  {leftPageNum}
                </div>
              )}
            </div>

            <div className={`${styles.bookPage} ${styles.bookPageRight}`}>
              <div className={styles.bookPageInner}>{rightPage}</div>
              {rightPageNum != null && (
                <div className={styles.pageNumber} aria-hidden="true">
                  {rightPageNum}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Попіксельний загнутий куточок «Попередня» (лівий нижній кут) */}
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

        {/* Попіксельний загнутий куточок «Наступна» (правий нижній кут, 1-в-1 з референсу) */}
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
      </div>
    </div>
  )
}
