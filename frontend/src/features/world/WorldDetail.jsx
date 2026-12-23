import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, ButtonGroup, LinearProgress, Tooltip } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import { useNotifications } from '../../shared/notifications/notificationContext'
import { rememberLastWorld } from '../../shared/utils/lastWorld'
import { scrollBehavior } from '../../shared/utils/motion'
import InfoCard from './InfoCard'
import WorldTopBar from './WorldTopBar'
import { CARD_META, LOCKED_CARDS, ROW_HEIGHT_PRESETS } from './worldLayoutConfig'
import { useWorldLayout } from './useWorldLayout'
import PlayersSection from './components/PlayersSection/PlayersSection'
import LocationsSection from './components/LocationsSection/LocationsSection'
import TodosSection from './components/TodosSection/TodosSection'
import HistorySection from './components/HistorySection/HistorySection'
import NotesSection from './components/NotesSection/NotesSection'
import ProjectsSection from './components/ProjectsSection/ProjectsSection'
import ExpandableCard from './components/shared/ExpandableCard'
import LocationViewerProvider from './components/shared/LocationViewer'
import { getWorldTheme } from './themes'
import useBiomeVars from './useBiomeVars'
import styles from './WorldDetail.module.css'

// Вікі лежить під дошкою, а налаштування відкривають зрідка: дошка не чекає на їхній код
const WikiSection = lazy(() => import('./components/WikiSection/WikiSection'))
const WorldEditDialog = lazy(() => import('./WorldEditDialog'))

function buildCardContent({ world, worldId, accent, userRole, onJumpToSection }) {
  return {
    info: () => (
      <InfoCard
        world={world}
        worldId={worldId}
        userRole={userRole}
        accent={accent}
        onJumpToSection={onJumpToSection}
      />
    ),
    players: () => (
      <ExpandableCard size="section" ariaLabel="Персонажі" showExpandBtn={false}>
        <PlayersSection worldId={worldId} accent={accent} userRole={userRole} />
      </ExpandableCard>
    ),
    locations: () => (
      <ExpandableCard size="section" ariaLabel="Локації" showExpandBtn={false}>
        <LocationsSection worldId={worldId} accent={accent} userRole={userRole} />
      </ExpandableCard>
    ),
    todos: () => (
      <ExpandableCard size="section" ariaLabel="Задачі" showExpandBtn={false}>
        <TodosSection worldId={worldId} accent={accent} userRole={userRole} />
      </ExpandableCard>
    ),
    history: () => (
      <ExpandableCard size="section" ariaLabel="Історія" showExpandBtn={false}>
        <HistorySection worldId={worldId} accent={accent} userRole={userRole} world={world} />
      </ExpandableCard>
    ),
    notes: () => (
      <ExpandableCard size="section" ariaLabel="Нотатки" showExpandBtn={false}>
        <NotesSection worldId={worldId} accent={accent} userRole={userRole} />
      </ExpandableCard>
    ),
    projects: () => (
      <ExpandableCard size="section" ariaLabel="Проєкти" showExpandBtn={false}>
        <ProjectsSection worldId={worldId} accent={accent} userRole={userRole} />
      </ExpandableCard>
    ),
  }
}

export default function WorldDetail({ onBack }) {
  const { worldId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const qc = useQueryClient()
  const { user } = useAuth()
  const isAuthenticated = Boolean(user)
  // На публічному посиланні для гостей сповіщень і пошуку немає
  const inApp = Boolean(useNotifications())
  const { notify } = useFeedback()
  const handleBack = useCallback(() => {
    if (window.history.state && window.history.state.idx > 0) navigate(-1)
    else if (onBack) onBack()
    else navigate(isAuthenticated ? '/app' : '/')
  }, [navigate, onBack, isAuthenticated])

  const {
    data: world,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: queryKeys.world(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/`).then((r) => r.data),
    retry: 1,
  })

  useDocumentTitle(world?.name || 'Світ')

  const isMember = Boolean(world?.current_user_role)
  useEffect(() => {
    if (isMember && user?.id) rememberLastWorld(user.id, worldId)
  }, [isMember, user?.id, worldId])

  const handleShare = useCallback(() => {
    const path = world?.is_public ? `/worlds/${worldId}` : `/app/worlds/${worldId}`
    const url = `${window.location.origin}${path}`
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        notify(
          world?.is_public
            ? 'Публічне посилання на світ скопійовано'
            : 'Посилання на світ скопійовано',
        )
      })
      .catch(() => {
        notify('Не вдалося скопіювати посилання')
      })
  }, [world?.is_public, worldId, notify])

  const isPublicGuest = !!world && world.is_public && !world.current_user_role
  const { data: myAccessRequests = [] } = useQuery({
    queryKey: queryKeys.myAccessRequests(),
    queryFn: () => api.get('/world-access-requests/mine/').then((r) => r.data),
    enabled: isPublicGuest && isAuthenticated,
  })
  const hasPendingRequest = myAccessRequests.some(
    (r) => String(r.world) === String(worldId) && r.status === 'pending',
  )
  const requestAccessMutation = useMutation({
    mutationFn: () => api.post(`/worlds/${worldId}/access-requests/`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.myAccessRequests() })
      notify('Запит на доступ надіслано власнику світу')
    },
    onError: (e) => {
      const data = e.response?.data
      const msg =
        (Array.isArray(data) ? data[0] : data?.detail || data?.non_field_errors?.[0]) ||
        'Не вдалося надіслати запит на доступ'
      notify(msg)
    },
  })

  const [editMode, setEditMode] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [settingsMounted, setSettingsMounted] = useState(false)
  const [previewTheme, setPreviewTheme] = useState(null)
  const [highlightedSlot, setHighlightedSlot] = useState(null)
  const highlightTimerRef = useRef(null)

  useEffect(
    () => () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
    },
    [],
  )

  const {
    boardRef,
    layout,
    rowConfigs,
    rowHeights,
    drag,
    resize,
    getRowCards,
    onToggleCard,
    handleRowConfigChange,
    handleRowHeightChange,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onResizeStart,
    onResizeEqualize,
    resetLayout,
  } = useWorldLayout(worldId, editMode)

  const jumpToSection = useCallback(
    (sectionId) => {
      const card = layout.cards.find((c) => c.id === sectionId)
      const scrollAndHighlight = () => {
        const target = document.getElementById(`slot-${sectionId}`)
        if (!target) return
        target.scrollIntoView({ behavior: scrollBehavior(), block: 'center' })
        setHighlightedSlot(sectionId)
        if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current)
        highlightTimerRef.current = setTimeout(() => {
          setHighlightedSlot(null)
        }, 1400)
      }
      if (card?.hidden) {
        onToggleCard(sectionId)
        requestAnimationFrame(() => requestAnimationFrame(scrollAndHighlight))
      } else {
        scrollAndHighlight()
      }
    },
    [layout.cards, onToggleCard],
  )

  // Посилання з ?section= веде до картки один раз на перехід, а не при кожному оновленні світу
  const sectionParam = searchParams.get('section')
  const handledJump = useRef(null)
  useEffect(() => {
    if (!world || !sectionParam || handledJump.current === location.key) return
    handledJump.current = location.key
    requestAnimationFrame(() => jumpToSection(sectionParam))
  }, [world, sectionParam, location.key, jumpToSection])

  // Динамічний список рядів: при 1 картці в ряду створюються ряди 8..12 — не ховаємо їх.
  const rowIndices = useMemo(() => {
    const rows = new Set([0])
    layout.cards.forEach((c) => {
      if (!c.hidden) rows.add(c.row)
    })
    return Array.from(rows).sort((a, b) => a - b)
  }, [layout.cards])

  useBiomeVars(world ? previewTheme || world.theme : null)

  if (isLoading) return <LinearProgress />
  if (isError || !world) {
    const status = error?.response?.status
    const title =
      status === 403
        ? 'Немає доступу до світу'
        : status === 404
          ? 'Світ не знайдено'
          : 'Не вдалося завантажити світ'
    return (
      <div className={styles.page}>
        <div className={styles.loadError}>
          <h2 className={styles.loadErrorTitle}>{title}</h2>
          <p className={styles.loadErrorText}>
            {status === 403
              ? 'Попроси власника надати доступ або перевір інший світ.'
              : 'Перевір адресу або спробуй ще раз.'}
          </p>
          <div className={styles.loadErrorActions}>
            <Button className={styles.publicBannerBtn} onClick={() => refetch()}>
              Спробувати ще
            </Button>
            <Button className={styles.publicBannerBtn} onClick={handleBack}>
              <ArrowBackIcon fontSize="small" />
              Назад
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const theme = getWorldTheme(previewTheme || world.theme)
  const accent = theme.accentRed
  const userRole = world.current_user_role
  const cardContent = buildCardContent({
    world,
    worldId,
    accent,
    userRole,
    onJumpToSection: jumpToSection,
  })
  const weights = layout.weights || {}

  const renderCard = (cardId, isSingle) => {
    const weight = weights[cardId] ?? CARD_META[cardId]?.defaultWeight
    const style = !isSingle && weight ? { flex: `${weight} 1 0%` } : {}
    const isDragging = drag?.id === cardId
    const isOver = drag?.over === cardId
    const slotClass = CARD_META[cardId]?.slotClass || ''
    const isLocked = editMode && LOCKED_CARDS.includes(cardId)
    const isHighlighted = highlightedSlot === cardId

    return (
      <div
        key={cardId}
        id={`slot-${cardId}`}
        data-slot-id={cardId}
        className={`${styles.slot} ${styles[slotClass]} ${isSingle ? styles.slotSingle : ''} ${isDragging ? styles.dragging : ''} ${isOver ? styles.dragOver : ''} ${isLocked ? styles.locked : ''} ${isHighlighted ? styles.slotHighlighted : ''}`}
        draggable={editMode && !isLocked}
        onDragStart={isLocked ? undefined : (e) => onDragStart(e, cardId)}
        onDragOver={isLocked ? undefined : (e) => onDragOver(e, cardId)}
        onDrop={isLocked ? undefined : (e) => onDrop(e, cardId)}
        onDragEnd={onDragEnd}
        style={style}
      >
        {cardContent[cardId]?.()}
        {editMode && !isLocked && (
          <>
            <div className={styles.dragHandle} title="Перетягни, щоб поміняти місцями">
              <DragIndicatorIcon fontSize="small" />
            </div>
            <Tooltip title="Приховати картку з дошки">
              <button
                type="button"
                className={styles.hideCardBtn}
                aria-label="Приховати картку"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleCard(cardId)
                }}
              >
                <VisibilityOffOutlinedIcon fontSize="small" />
              </button>
            </Tooltip>
          </>
        )}
      </div>
    )
  }

  const renderRow = (rowCards) => {
    const isSingle = rowCards.length === 1
    const result = []
    for (let i = 0; i < rowCards.length; i++) {
      result.push(renderCard(rowCards[i].id, isSingle))
      if (i < rowCards.length - 1) {
        const leftId = rowCards[i].id
        const rightId = rowCards[i + 1].id
        const locked = editMode && (LOCKED_CARDS.includes(leftId) || LOCKED_CARDS.includes(rightId))
        result.push(
          <div
            key={`resize-${leftId}-${rightId}`}
            className={`${styles.resizeBar} ${editMode && !locked ? styles.resizeBarVisible : ''}`}
            title={
              editMode && !locked
                ? 'Тягни для зміни ширини · Подвійний клік — вирівняти'
                : undefined
            }
            onMouseDown={
              editMode && !locked ? (e) => onResizeStart(e, leftId, rightId, rowCards) : undefined
            }
            onDoubleClick={
              editMode && !locked ? () => onResizeEqualize(leftId, rightId, rowCards) : undefined
            }
          >
            <div className={styles.resizeBarLine} />
          </div>,
        )
      }
    }
    return result
  }

  return (
    <LocationViewerProvider worldId={worldId} accent={accent}>
      <div
        className={`${styles.page} ${editMode ? styles.editMode : ''} ${resize ? styles.resizing : ''}`}
        data-theme={theme.isDark ? 'dark' : 'light'}
        style={{
          colorScheme: theme.isDark ? 'dark' : 'light',
          '--page-bg': theme.pageBg,
          '--page-ink': theme.ink,
          '--page-soft': theme.soft,
          '--page-soft-hover': theme.softHover,
          '--page-active-bg': theme.activeBg,
          '--page-active-bg-hover': theme.activeBgHover,
          '--page-active-ink': theme.activeInk,
          '--page-row-bg': theme.rowBg,
          '--page-row-label': theme.rowLabel,
          '--page-outline': theme.outline,
          '--page-outline-hover': theme.outlineHover,
          '--page-dragover': theme.dragOver,
          '--page-resize': theme.resize,
          '--page-resize-active': theme.resizeActive,
        }}
      >
        <WorldTopBar
          userRole={userRole}
          editMode={editMode}
          showNavTools={inApp}
          onBack={handleBack}
          onShare={handleShare}
          onResetLayout={resetLayout}
          onOpenSettings={() => {
            setSettingsMounted(true)
            setEditDialogOpen(true)
          }}
          onToggleEditMode={() => setEditMode((v) => !v)}
        />

        <main id="main-content" ref={boardRef} className={styles.board}>
          {rowIndices.map((rowIndex) => {
            const heightKey = rowHeights[rowIndex] || 'md'
            const rowMaxHeight = (ROW_HEIGHT_PRESETS[heightKey] || ROW_HEIGHT_PRESETS.md).maxHeight
            return (
              <div key={rowIndex} className={styles.rowWrapper}>
                {editMode && rowIndex > 0 && (
                  <div className={styles.rowControls}>
                    <span className={styles.rowLabel}>Ряд {rowIndex}</span>
                    <ButtonGroup className={styles.cardsPerRowGroup} aria-label="Карток у ряду">
                      {[1, 2, 3].map((value) => (
                        <Button
                          key={value}
                          className={`${styles.cardsPerRowBtn} ${(rowConfigs[rowIndex] || 2) === value ? styles.cardsPerRowBtnActive : ''}`}
                          onClick={() => handleRowConfigChange(rowIndex, value)}
                        >
                          {value}
                        </Button>
                      ))}
                    </ButtonGroup>
                    <span className={styles.rowControlsDivider} aria-hidden="true" />
                    <span className={styles.rowLabel}>Висота</span>
                    <ButtonGroup className={styles.cardsPerRowGroup} aria-label="Висота ряду">
                      {Object.values(ROW_HEIGHT_PRESETS).map((preset) => (
                        <Button
                          key={preset.id}
                          title={preset.title}
                          className={`${styles.cardsPerRowBtn} ${heightKey === preset.id ? styles.cardsPerRowBtnActive : ''}`}
                          onClick={() => handleRowHeightChange(rowIndex, preset.id)}
                        >
                          {preset.label}
                        </Button>
                      ))}
                    </ButtonGroup>
                  </div>
                )}
                <div
                  className={`${styles.row} ${rowIndex === 0 ? styles.rowTop : ''} ${rowIndex === 1 ? styles.rowBottom : ''}`}
                  style={rowIndex > 0 ? { '--row-max-h': `${rowMaxHeight}px` } : undefined}
                >
                  {renderRow(getRowCards(rowIndex))}
                </div>
                {rowIndex === 0 && isPublicGuest && (
                  <div className={styles.publicBanner} role="status">
                    <span>Публічний світ — режим перегляду</span>
                    {isAuthenticated ? (
                      <Button
                        size="small"
                        className={styles.publicBannerBtn}
                        disabled={hasPendingRequest || requestAccessMutation.isPending}
                        onClick={() => requestAccessMutation.mutate()}
                      >
                        {hasPendingRequest
                          ? 'Запит надіслано'
                          : requestAccessMutation.isPending
                            ? 'Надсилаємо…'
                            : 'Запросити доступ'}
                      </Button>
                    ) : (
                      <Button
                        size="small"
                        className={styles.publicBannerBtn}
                        onClick={() => navigate('/login', { state: { from: location } })}
                      >
                        Увійти, щоб долучитися
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </main>

        <section
          id="slot-wiki"
          aria-label="Вікі світу"
          className={`${styles.wikiBookBleed} ${highlightedSlot === 'wiki' ? styles.slotHighlighted : ''}`}
        >
          <Suspense fallback={<div className={styles.wikiPlaceholder} />}>
            <WikiSection worldId={worldId} userRole={userRole} world={world} />
          </Suspense>
        </section>

        {settingsMounted && (
          <Suspense fallback={null}>
            <WorldEditDialog
              open={editDialogOpen}
              onClose={() => {
                setEditDialogOpen(false)
                setPreviewTheme(null)
              }}
              world={world}
              worldId={worldId}
              layout={layout}
              onToggleCard={onToggleCard}
              editMode={editMode}
              onToggleEditMode={() => setEditMode((v) => !v)}
              onResetLayout={resetLayout}
              onPreviewTheme={setPreviewTheme}
            />
          </Suspense>
        )}
      </div>
    </LocationViewerProvider>
  )
}
