import { createContext, useContext, useMemo, useRef, useState, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import CloseIcon from '@mui/icons-material/Close'
import { Fullscreen as FullscreenIcon, FullscreenExit as FullscreenExitIcon, OpenInFull as OpenInFullIcon } from '../../../../shared/components/PixelIcon/icons'
import {
  hasMuiModalOpen,
  isTopModal,
  lockBody,
  popModal,
  pushModal,
  unlockBody,
} from '../../../../shared/utils/modalStack'
import styles from './ExpandableCard.module.css'

// Дозволяє вкладеному контенту знати стан розгортання та відкрити модалку
export const ExpandableCardContext = createContext({
  expanded: false,
  open: () => {},
  autoOpen: () => {},
  modal: false,
  full: false,
  registerInlineExpand: () => () => {},
})

/**
 * Обгортка з анімацією розгортання картки на весь екран.
 *
 * Додаткові пропси (зворотно сумісні — секції світу працюють як раніше):
 * - clickOpens      — вся картка клікабельна (відкриває розгорнутий вигляд)
 * - showExpandBtn   — ховати/показувати круглу кнопку-іконку в кутку
 * - expandedContent — контент модалки; якщо функція, викликається як
 *                     expandedContent({ close }), де close закриває модалку
 * - wide            — ширша розгорнута модалка (для секції локацій)
 * - extraWide       — ще просторіша модалка (для секції вікі)
 * - onClose         — необов'язковий колбек, викликається коли модалка
 *                     повністю закрилась (після анімації). Зручно, щоб
 *                     скинути стан редагування/чернетки всередині.
 */
export default function ExpandableCard({
  children,
  className = '',
  clickOpens = false,
  showExpandBtn = true,
  expandedContent = null,
  wide = false,
  extraWide = false,
  // Додатковий клас на вікно модалки (напр. автопідгін розміру під контент).
  // Необов'язковий, на решту карток не впливає.
  modalClassName = '',
  // Миттєве відкриття/закриття без фаз анімації (переглядачі фото тощо).
  instant = false,
  // Чи показувати кнопку розгортання на весь екран на ПК.
  // Якщо false — замість неї показується кнопка закриття ×.
  allowFullscreen = true,
  // Доступна назва діалогу для скрінрідерів.
  ariaLabel = 'Розгорнута картка світу',
  // Викликається перед закриттям через бекдроп/Esc/×; якщо поверне false — закриття скасовується.
  beforeClose = null,
  // Викликається один раз при переході expanded: true -> false
  // (після завершення анімації закриття).
  onClose = null,
}) {
  const cardRef = useRef(null)
  const modalRef = useRef(null)
  const modalIdRef = useRef(null)
  if (!modalIdRef.current) modalIdRef.current = Symbol('expandable-card')

  const [expanded, setExpanded] = useState(false)
  const [closing, setClosing] = useState(false)
  const [fading, setFading] = useState(false)
  const [rect, setRect] = useState(null)
  const [closeFromRect, setCloseFromRect] = useState(null)
  const [portalTheme, setPortalTheme] = useState('light')
  const prevFocusRef = useRef(null)
  const backdropPressedRef = useRef(false)

  // Режим «на весь екран»: full — цільовий стан, fullAnim — активна
  // анімація переходу ('in' | 'out' | null)
  const [full, setFull] = useState(false)
  const [fullAnim, setFullAnim] = useState(null)
  const fullTimer = useRef(null)

  // На ≤768px розгорнута картка вже займає весь екран — передаємо full=true,
  // щоб пошук і фільтри у секціях були доступні на мобільних.
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 768px)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia('(max-width: 768px)')
    const onChange = (e) => setIsMobile(e.matches)
    setIsMobile(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  const effectiveFull = full || isMobile

  const closeTimer = useRef(null)
  const fadeTimer = useRef(null)
  const clearTimers = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
    if (fadeTimer.current) {
      clearTimeout(fadeTimer.current)
      fadeTimer.current = null
    }
  }, [])

  const finishClose = useCallback(() => {
    clearTimers()
    setExpanded(false)
    setClosing(false)
    setFading(false)
    setRect(null)
    setCloseFromRect(null)
    setFull(false)
    setFullAnim(null)
    if (prevFocusRef.current?.isConnected) prevFocusRef.current.focus?.()
  }, [clearTimers])

  const startFadeOut = useCallback(() => {
    clearTimers()
    // Коли окремого expandedContent немає, модалка вже показує компактний вигляд
    // на своєму точному місці — одразу завершуємо без затримки, щоб картка була
    // клікабельною миттєво.
    if (!expandedContent) {
      finishClose()
      return
    }
    setFading(true)
    // Страховка на випадок prefers-reduced-motion або jsdom, де transitionend не спрацьовує
    fadeTimer.current = setTimeout(() => {
      fadeTimer.current = null
      finishClose()
    }, 150)
  }, [clearTimers, expandedContent, finishClose])

  const open = useCallback(() => {
    const el = cardRef.current
    if (!el) return
    prevFocusRef.current = document.activeElement
    setPortalTheme(el.closest('[data-theme]')?.getAttribute('data-theme') || 'light')
    setRect(el.getBoundingClientRect())
    setCloseFromRect(null)
    setClosing(false)
    setFading(false)
    setFull(false)
    setFullAnim(null)
    if (fullTimer.current) {
      clearTimeout(fullTimer.current)
      fullTimer.current = null
    }
    clearTimers()
    setExpanded(true)
  }, [clearTimers])

  const stateRef = useRef({ expanded: false, closing: false })
  stateRef.current = { expanded, closing }

  const close = useCallback(() => {
    if (!stateRef.current.expanded || stateRef.current.closing) return
    if (fullTimer.current) {
      clearTimeout(fullTimer.current)
      fullTimer.current = null
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (instant || reducedMotion) {
      finishClose()
      return
    }

    // Переміряємо реальні координати модалки і картки перед згортанням,
    // щоб анімація завжди стартувала з фактичного положення (включно з повним екраном)
    // і точно потрапляла на актуальний слот картки.
    const currentModalRect = modalRef.current?.getBoundingClientRect()
    const currentCardRect = cardRef.current?.getBoundingClientRect()
    if (currentCardRect && (currentCardRect.width > 0 || currentCardRect.height > 0)) {
      setRect(currentCardRect)
    }
    if (currentModalRect && (currentModalRect.width > 0 || currentModalRect.height > 0)) {
      setCloseFromRect(currentModalRect)
    }

    setClosing(true)
    setFading(false)
    setFull(false)
    setFullAnim(null)
    clearTimers()
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      startFadeOut()
    }, 320)
  }, [clearTimers, finishClose, instant, startFadeOut])

  const toggleFull = useCallback(() => {
    if (stateRef.current.closing) return
    if (fullTimer.current) clearTimeout(fullTimer.current)
    if (!full) {
      setFull(true)
      setFullAnim('in')
    } else {
      // Повернення окремою анімацією. Клас НЕ знімаємо після неї:
      // зняття перезапустило б базову modalExpand з нуля (повторна максимізація).
      // modalFullOut у forwards-режимі тримає кінцеву геометрію звичайної модалки.
      setFullAnim('out')
      fullTimer.current = setTimeout(() => {
        fullTimer.current = null
        setFull(false)
      }, 280)
    }
  }, [full])

  useEffect(
    () => () => {
      if (fullTimer.current) clearTimeout(fullTimer.current)
      if (closeTimer.current) clearTimeout(closeTimer.current)
      if (fadeTimer.current) clearTimeout(fadeTimer.current)
    },
    [],
  )

  // Блокування скролу body прив'язане до життєвого циклу відкритої модалки
  // (знімається одразу на початку закриття або при анмаунті — без витоків у StrictMode).
  useEffect(() => {
    if (!expanded || closing) return undefined
    const modalId = modalIdRef.current
    lockBody(modalId)
    return () => {
      unlockBody(modalId)
    }
  }, [expanded, closing])

  // Сповіщаємо батька про повне закриття модалки (після анімації),
  // щоб можна було скинути внутрішній стан (редагування, чернетка).
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const wasExpandedRef = useRef(false)
  useEffect(() => {
    if (wasExpandedRef.current && !expanded) {
      onCloseRef.current?.()
    }
    wasExpandedRef.current = expanded
  }, [expanded])

  const beforeCloseRef = useRef(beforeClose)
  beforeCloseRef.current = beforeClose
  const requestClose = useCallback(() => {
    if (beforeCloseRef.current && beforeCloseRef.current() === false) return
    close()
  }, [close])

  const onBackdropPointerDown = (e) => {
    backdropPressedRef.current = e.target === e.currentTarget
  }

  const onBackdropClick = (e) => {
    if (closing) return
    // Якщо клік почався всередині модалки (наприклад, виділення тексту),
    // не закриваємо її при відпусканні курсора на фоні.
    if (e.target !== e.currentTarget) return
    if (e.detail !== 0 && !backdropPressedRef.current) return
    backdropPressedRef.current = false
    // На повному екрані видно лише верхню смугу фону — клік по ній
    // згортає до звичайної модалки, а не закриває картку
    if (full) toggleFull()
    else requestClose()
  }

  useEffect(() => {
    if (!expanded) return undefined
    const modalId = modalIdRef.current
    pushModal(modalId)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (e.defaultPrevented || !isTopModal(modalId) || hasMuiModalOpen()) return
        e.preventDefault()
        requestClose()
      }
      if (e.key === 'Tab') {
        if (!isTopModal(modalId) || hasMuiModalOpen()) return
        const focusable = modalRef.current?.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        )
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    if (modalRef.current && !modalRef.current.contains(document.activeElement)) {
      modalRef.current.focus({ preventScroll: true })
    }
    return () => {
      document.removeEventListener('keydown', onKey)
      popModal(modalId)
    }
  }, [expanded, requestClose])

  const onModalAnimEnd = (e) => {
    if (e.target !== modalRef.current) return
    if (closing && !fading) {
      startFadeOut()
    }
  }

  const onModalTransitionEnd = (e) => {
    if (e.target !== modalRef.current || e.propertyName !== 'opacity') return
    if (fading) {
      finishClose()
    }
  }

  const [hasInlineExpand, setHasInlineExpand] = useState(false)
  const registerInlineExpand = useCallback(() => {
    setHasInlineExpand(true)
    return () => setHasInlineExpand(false)
  }, [])

  const autoOpenedRef = useRef(false)
  const autoOpen = useCallback(() => {
    if (autoOpenedRef.current) return
    autoOpenedRef.current = true
    open()
  }, [open])

  // Прихована копія (wrapper) і копія в модалці отримують різний контекст:
  // під час закриття одразу перемикаємо modal=false, щоб контент усередині
  // картки не лишався розгорнутим до кінця стиснення й не підмінявся різко в кінці.
  const collapsedCtx = useMemo(
    () => ({ expanded, open, autoOpen, close, modal: false, full: false, registerInlineExpand }),
    [expanded, open, autoOpen, close, registerInlineExpand],
  )
  const modalCtx = useMemo(
    () => ({
      expanded: !closing,
      open: () => {},
      autoOpen: () => {},
      close,
      modal: !closing,
      full: closing ? false : effectiveFull,
      registerInlineExpand: () => () => {},
    }),
    [closing, close, effectiveFull],
  )

  // Під час відкритого стану не тримаємо дублікат children у прихованій обгортці,
  // а на початку closing монтуємо його завчасно (до завершення стиснення),
  // щоб картка вже була готова без стрибка верстки.
  const unmountCollapsed = expanded && !closing && !fading && !expandedContent

  const modalStyle = rect
    ? {
        '--origin-x': `${rect.left}px`,
        '--origin-y': `${rect.top}px`,
        '--origin-w': `${rect.width}px`,
        '--origin-h': `${rect.height}px`,
        ...(closeFromRect
          ? {
              '--close-from-x': `${closeFromRect.left}px`,
              '--close-from-y': `${closeFromRect.top}px`,
              '--close-from-w': `${closeFromRect.width}px`,
              '--close-from-h': `${closeFromRect.height}px`,
            }
          : null),
      }
    : undefined

  return (
    <>
      <ExpandableCardContext.Provider value={collapsedCtx}>
        <div
          ref={cardRef}
          className={`${styles.wrapper} ${
            fading ? styles.isClosing : expanded ? styles.isExpanded : ''
          } ${className}`}
          onClick={clickOpens ? open : undefined}
          style={clickOpens ? { cursor: 'pointer' } : undefined}
        >
          {unmountCollapsed ? (
            <div aria-hidden="true" style={{ height: rect ? `${rect.height}px` : undefined }} />
          ) : (
            children
          )}
          {showExpandBtn && !hasInlineExpand && !unmountCollapsed && (
            <button
              type="button"
              className={styles.expandBtn}
              onClick={(e) => {
                e.stopPropagation()
                open()
              }}
              aria-label="Розгорнути картку"
            >
              <OpenInFullIcon fontSize="small" />
            </button>
          )}
        </div>
      </ExpandableCardContext.Provider>

      {expanded &&
        rect &&
        createPortal(
          <ExpandableCardContext.Provider value={modalCtx}>
            <div
              className={`${styles.backdrop} ${closing ? styles.backdropClosing : ''}`}
              data-theme={portalTheme}
              onPointerDown={onBackdropPointerDown}
              onClick={onBackdropClick}
            >
              <div
                ref={modalRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabel}
                className={`${styles.modal} ${wide ? styles.modalWide : ''} ${
                  extraWide ? styles.modalExtraWide : ''
                } ${modalClassName} ${
                  closing ? styles.modalClosing : ''
                } ${closing && closeFromRect ? styles.modalClosingMeasured : ''} ${
                  fading ? styles.modalFadingOut : ''
                } ${fullAnim === 'in' ? styles.modalFullIn : ''} ${
                  fullAnim === 'out' ? styles.modalFullOut : ''
                }`}
                style={modalStyle}
                onAnimationEnd={onModalAnimEnd}
                onTransitionEnd={onModalTransitionEnd}
              >
                <div className={`${styles.modalControls} ${closing ? styles.modalControlsHidden : ''}`}>
                  {!isMobile && allowFullscreen && (
                    <button
                      type="button"
                      className={styles.fullBtn}
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleFull()
                      }}
                      aria-label={full ? 'Згорнути з повного екрана' : 'На весь екран'}
                      title={full ? 'Згорнути з повного екрана' : 'На весь екран'}
                    >
                      {full ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
                    </button>
                  )}
                  {(isMobile || !allowFullscreen) && (
                    <button
                      type="button"
                      className={styles.closeBtn}
                      onClick={(e) => {
                        e.stopPropagation()
                        requestClose()
                      }}
                      aria-label="Закрити"
                      title="Закрити (Esc)"
                    >
                      <CloseIcon fontSize="small" />
                    </button>
                  )}
                </div>
                <div
                  className={`${styles.modalContent} ${effectiveFull && !closing ? 'wl-modal-full' : ''} ${
                    closing && expandedContent ? styles.modalContentFading : ''
                  }`}
                >
                  {typeof expandedContent === 'function'
                    ? expandedContent({ close })
                    : (expandedContent ?? children)}
                </div>
              </div>
            </div>
          </ExpandableCardContext.Provider>,
          document.body,
        )}
    </>
  )
}

export function useExpandableCard() {
  return useContext(ExpandableCardContext)
}

// Відкриває батьківську ExpandableCard одразу після монтування (використовується при
// кліку на «Додати» або конкретний елемент у згорнутому стані картки).
export function AutoOpen() {
  const { autoOpen } = useExpandableCard()
  useEffect(() => {
    autoOpen()
  }, [autoOpen])
  return null
}
