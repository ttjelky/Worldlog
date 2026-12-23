import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import CloseIcon from '@mui/icons-material/Close'
import OpenInFullIcon from '@mui/icons-material/OpenInFull'
import {
  hasMuiModalOpen,
  isTopModal,
  lockBody,
  popModal,
  pushModal,
  unlockBody,
} from '../../../../shared/utils/modalStack'
import styles from './ExpandableCard.module.css'
import { ExpandableCardContext, useExpandableCard } from './expandableCardContext'

const CLOSE_MS = 160

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Поза світом на body немає кольорів теми: тло вікна й × беруть тон від акценту сторінки
const accentVars = (accent) =>
  accent && {
    '--biome-accent': accent,
    '--biome-card': `color-mix(in srgb, ${accent} 11%, #ffffff)`,
  }

/**
 * Картка, що відкривається у вікні. Розмірів рівно два:
 * - size="section" — весь розділ, одразу великим вікном;
 * - size="item"    — один елемент, висота за вмістом.
 *
 * - clickOpens      — вікно відкриває клік по всій картці
 * - showExpandBtn   — кругла кнопка розгортання в кутку
 * - expandedContent — вміст вікна; функція отримує { close }.
 *                     Без нього у вікні показуються children
 * - modalClassName  — додатковий клас вікна (перегляд фото)
 * - instant         — без анімації
 * - onClose         — викликається, коли вікно вже закрите
 */
export default function ExpandableCard({
  children,
  className = '',
  clickOpens = false,
  showExpandBtn = true,
  expandedContent = null,
  size = 'item',
  modalClassName = '',
  instant = false,
  ariaLabel = 'Розгорнута картка світу',
  onClose = null,
  accent,
}) {
  const cardRef = useRef(null)
  const modalRef = useRef(null)
  const [modalId] = useState(() => Symbol('expandable-card'))
  const prevFocusRef = useRef(null)
  const backdropPressedRef = useRef(false)
  const closeTimer = useRef(null)
  const dirtyRef = useRef(false)

  const [expanded, setExpanded] = useState(false)
  const [closing, setClosing] = useState(false)
  const [payload, setPayload] = useState(null)
  const [origin, setOrigin] = useState('50% 50%')
  const [portalTheme, setPortalTheme] = useState('light')
  // Дія, що чекає на відповідь про незбережені зміни
  const [pendingAction, setPendingAction] = useState(null)

  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const open = useCallback((nextPayload = null) => {
    const el = cardRef.current
    if (!el) return
    clearTimeout(closeTimer.current)
    prevFocusRef.current = document.activeElement
    dirtyRef.current = false
    // Вікно виростає з боку того, що натиснули
    const cardRect = el.getBoundingClientRect()
    const rect = cardRect.width ? cardRect : prevFocusRef.current.getBoundingClientRect()
    setOrigin(
      rect.width
        ? `${Math.round(((rect.left + rect.width / 2) / window.innerWidth) * 100)}% ${Math.round(
            ((rect.top + rect.height / 2) / window.innerHeight) * 100,
          )}%`
        : '50% 50%',
    )
    setPortalTheme(el.closest('[data-theme]')?.getAttribute('data-theme') || 'light')
    // onClick={open} передає подію, а не дані
    setPayload(nextPayload?.nativeEvent ? null : nextPayload)
    setPendingAction(null)
    setClosing(false)
    setExpanded(true)
  }, [])

  const finishClose = useCallback(() => {
    setExpanded(false)
    setClosing(false)
    setPayload(null)
    if (prevFocusRef.current?.isConnected) prevFocusRef.current.focus?.({ preventScroll: true })
    onCloseRef.current?.()
  }, [])

  const close = useCallback(() => {
    dirtyRef.current = false
    setPendingAction(null)
    clearTimeout(closeTimer.current)
    if (instant || prefersReducedMotion()) {
      finishClose()
      return
    }
    setClosing(true)
    closeTimer.current = setTimeout(finishClose, CLOSE_MS)
  }, [finishClose, instant])

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  const setDirty = useCallback((value) => {
    dirtyRef.current = value
  }, [])

  const guard = useCallback((action) => {
    if (dirtyRef.current) setPendingAction(() => action)
    else action()
  }, [])

  const requestClose = useCallback(() => guard(close), [guard, close])

  useEffect(() => {
    if (!expanded || closing) return undefined
    lockBody(modalId)
    return () => unlockBody(modalId)
  }, [expanded, closing, modalId])

  useEffect(() => {
    if (!expanded || closing) return undefined
    pushModal(modalId)
    const onKey = (e) => {
      if (!isTopModal(modalId) || hasMuiModalOpen()) return
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault()
        if (pendingAction) setPendingAction(null)
        else requestClose()
      }
      if (e.key === 'Tab') {
        const focusable = [
          ...(modalRef.current?.querySelectorAll(
            'button:not(:disabled), [href], input:not([hidden]):not(:disabled), select, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
          ) || []),
        ]
        if (!focusable.length) return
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
    return () => {
      document.removeEventListener('keydown', onKey)
      popModal(modalId)
    }
  }, [expanded, closing, modalId, pendingAction, requestClose])

  useEffect(() => {
    if (expanded && modalRef.current && !modalRef.current.contains(document.activeElement)) {
      modalRef.current.focus({ preventScroll: true })
    }
  }, [expanded])

  const onBackdropClick = (e) => {
    // Клік, що почався всередині вікна (виділення тексту), його не закриває
    if (e.target !== e.currentTarget) return
    if (e.detail !== 0 && !backdropPressedRef.current) return
    backdropPressedRef.current = false
    requestClose()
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

  const collapsedCtx = useMemo(
    () => ({
      expanded,
      modal: false,
      payload: null,
      open,
      autoOpen,
      close,
      guard: (action) => action(),
      setDirty: () => {},
      registerInlineExpand,
    }),
    [expanded, open, autoOpen, close, registerInlineExpand],
  )
  const modalCtx = useMemo(
    () => ({
      expanded: true,
      modal: true,
      payload,
      open: () => {},
      autoOpen: () => {},
      close,
      guard,
      setDirty,
      registerInlineExpand: () => () => {},
    }),
    [payload, close, guard, setDirty],
  )

  return (
    <>
      <ExpandableCardContext.Provider value={collapsedCtx}>
        <div
          ref={cardRef}
          className={`${styles.wrapper} ${className}`}
          onClick={clickOpens ? () => open() : undefined}
          onKeyDown={
            clickOpens
              ? (e) => {
                  if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                  e.preventDefault()
                  open()
                }
              : undefined
          }
          role={clickOpens ? 'group' : undefined}
          aria-label={clickOpens ? ariaLabel : undefined}
          tabIndex={clickOpens ? 0 : undefined}
          style={clickOpens ? { cursor: 'pointer' } : undefined}
        >
          {children}
          {showExpandBtn && !hasInlineExpand && (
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
        createPortal(
          <ExpandableCardContext.Provider value={modalCtx}>
            {/* Портал у React спливає до картки: клік у вікні не має її відкривати */}
            <div
              className={`${styles.backdrop} ${closing ? styles.backdropClosing : ''}`}
              data-theme={portalTheme}
              style={accentVars(accent)}
              onPointerDown={(e) => {
                backdropPressedRef.current = e.target === e.currentTarget
              }}
              onClick={(e) => {
                e.stopPropagation()
                onBackdropClick(e)
              }}
            >
              <div
                ref={modalRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabel}
                className={`${styles.modal} ${
                  size === 'section' ? `${styles.modalSection} wl-section-window` : styles.modalItem
                } ${instant ? styles.modalInstant : ''} ${modalClassName}`}
                style={{ transformOrigin: origin }}
              >
                <div className={styles.modalContent}>
                  {typeof expandedContent === 'function'
                    ? expandedContent({ close })
                    : (expandedContent ?? children)}
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={requestClose}
                  aria-label="Закрити"
                  title="Закрити (Esc)"
                >
                  <CloseIcon fontSize="small" />
                </button>
                {pendingAction && (
                  <div className={styles.discardBar} role="alert">
                    <span>Є незбережені зміни. Відкинути їх?</span>
                    <div className={styles.discardActions}>
                      <button
                        type="button"
                        autoFocus
                        className={styles.discardStay}
                        onClick={() => setPendingAction(null)}
                      >
                        Залишитись
                      </button>
                      <button
                        type="button"
                        className={styles.discardConfirm}
                        onClick={() => {
                          const action = pendingAction
                          dirtyRef.current = false
                          setPendingAction(null)
                          action()
                        }}
                      >
                        Відкинути
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </ExpandableCardContext.Provider>,
          document.body,
        )}
    </>
  )
}

// Відкриває батьківську картку одразу після монтування
export function AutoOpen() {
  const { autoOpen } = useExpandableCard()
  useEffect(() => {
    autoOpen()
  }, [autoOpen])
  return null
}

// Вікно без картки на дошці: форма нового запису чи редагування.
// Існує, поки його рендерять; onClose має прибрати його зі стану.
// accent потрібен поза світом, де на body немає кольорів теми.
export function ItemWindow({ children, onClose, ariaLabel, accent }) {
  return (
    <ExpandableCard
      accent={accent}
      className={styles.windowAnchor}
      showExpandBtn={false}
      ariaLabel={ariaLabel}
      onClose={onClose}
      expandedContent={children}
    >
      <AutoOpen />
    </ExpandableCard>
  )
}
