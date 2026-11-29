import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, ButtonGroup, LinearProgress } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../auth'
import { queryKeys } from '../../shared/api/queryKeys'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFeedback } from '../../shared/feedback/FeedbackProvider'
import InfoCard from './InfoCard'
import WorldEditDialog from './WorldEditDialog'
import ThemeDialog from './ThemeDialog'
import WorldTopBar from './WorldTopBar'
import { CARD_META, LOCKED_CARDS, useWorldLayout } from './useWorldLayout'
import PlayersSection from './components/PlayersSection/PlayersSection'
import LocationsSection from './components/LocationsSection/LocationsSection'
import TodosSection from './components/TodosSection/TodosSection'
import HistorySection from './components/HistorySection/HistorySection'
import NotesSection from './components/NotesSection/NotesSection'
import ProjectsSection from './components/ProjectsSection/ProjectsSection'
import BookmarksSection from './components/BookmarksSection/BookmarksSection'
import IdeasSection from './components/IdeasSection/IdeasSection'
import WikiSection from './components/WikiSection/WikiSection'
import RelationshipsSection from './components/RelationshipsSection/RelationshipsSection'
import CardsMenu from './components/CardsMenu/CardsMenu'
import ExpandableCard from './components/shared/ExpandableCard'
import LocationViewerProvider from './components/shared/LocationViewer'
import { getWorldTheme, themeDialogStyle } from './themes'
import styles from './WorldDetail.module.css'

function buildCardContent({ world, worldId, red, green, userRole }) {
  return {
    info: () => (
      <ExpandableCard wide>
        <InfoCard world={world} worldId={worldId} userRole={userRole} accent={red} />
      </ExpandableCard>
    ),
    players: () => (
      <ExpandableCard>
        <PlayersSection worldId={worldId} accent={green} userRole={userRole} />
      </ExpandableCard>
    ),
    locations: () => (
      <ExpandableCard wide>
        <LocationsSection worldId={worldId} accent={red} userRole={userRole} />
      </ExpandableCard>
    ),
    todos: () => (
      <ExpandableCard wide>
        <TodosSection worldId={worldId} accent={green} userRole={userRole} />
      </ExpandableCard>
    ),
    history: () => (
      <ExpandableCard modalClassName="wl-history-modal">
        <HistorySection worldId={worldId} accent={red} userRole={userRole} world={world} />
      </ExpandableCard>
    ),
    notes: () => (
      <ExpandableCard>
        <NotesSection worldId={worldId} accent={green} userRole={userRole} />
      </ExpandableCard>
    ),
    projects: () => (
      <ExpandableCard>
        <ProjectsSection worldId={worldId} accent={red} userRole={userRole} />
      </ExpandableCard>
    ),
    bookmarks: () => (
      <ExpandableCard>
        <BookmarksSection worldId={worldId} accent={red} userRole={userRole} />
      </ExpandableCard>
    ),
    ideas: () => (
      <ExpandableCard>
        <IdeasSection worldId={worldId} accent={green} userRole={userRole} />
      </ExpandableCard>
    ),
    wiki: () => (
      <ExpandableCard extraWide>
        <WikiSection worldId={worldId} accent={green} userRole={userRole} />
      </ExpandableCard>
    ),
    relationships: () => (
      <ExpandableCard extraWide>
        <RelationshipsSection worldId={worldId} accent={green} userRole={userRole} />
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

  const sectionParam = searchParams.get('section')
  useEffect(() => {
    if (!world || !sectionParam) return
    const target = document.getElementById(`slot-${sectionParam}`)
    if (target) {
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    }
  }, [world, sectionParam])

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
  const [themeDialogOpen, setThemeDialogOpen] = useState(false)
  const [cardsMenuOpen, setCardsMenuOpen] = useState(false)

  const {
    boardRef,
    layout,
    rowConfigs,
    drag,
    resize,
    getRowCards,
    onToggleCard,
    handleRowConfigChange,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onResizeStart,
    resetLayout,
  } = useWorldLayout(worldId, editMode)

  // Динамічний список рядів: при 1 картці в ряду створюються ряди 8..12 — не ховаємо їх.
  const rowIndices = useMemo(() => {
    const rows = new Set([0])
    layout.cards.forEach((c) => {
      if (!c.hidden) rows.add(c.row)
    })
    return Array.from(rows).sort((a, b) => a - b)
  }, [layout.cards])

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
            <Button className={styles.worldEditBtn} onClick={() => refetch()}>
              Спробувати ще
            </Button>
            <Button className={styles.worldEditBtn} onClick={handleBack}>
              <ArrowBackIcon fontSize="small" />
              Назад
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const theme = getWorldTheme(world.theme)
  const red = theme.accentRed
  const green = theme.accentGreen
  const userRole = world.current_user_role
  const cardContent = buildCardContent({ world, worldId, red, green, userRole })
  const { flexes } = layout

  const renderCard = (cardId, isSingle) => {
    const flex = flexes[cardId]
    const style = flex ? { flex: `1 1 ${flex}px` } : {}
    const isDragging = drag?.id === cardId
    const isOver = drag?.over === cardId
    const slotClass = CARD_META[cardId]?.slotClass || ''
    const isLocked = editMode && LOCKED_CARDS.includes(cardId)

    return (
      <div
        key={cardId}
        id={`slot-${cardId}`}
        data-slot-id={cardId}
        className={`${styles.slot} ${styles[slotClass]} ${isSingle ? styles.slotSingle : ''} ${isDragging ? styles.dragging : ''} ${isOver ? styles.dragOver : ''} ${isLocked ? styles.locked : ''}`}
        draggable={editMode && !isLocked}
        onDragStart={isLocked ? undefined : (e) => onDragStart(e, cardId)}
        onDragOver={isLocked ? undefined : (e) => onDragOver(e, cardId)}
        onDrop={isLocked ? undefined : (e) => onDrop(e, cardId)}
        onDragEnd={onDragEnd}
        style={style}
      >
        {cardContent[cardId]?.()}
        {editMode && !isLocked && (
          <div className={styles.dragHandle}>
            <DragIndicatorIcon fontSize="small" />
          </div>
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
        const locked =
          editMode && (LOCKED_CARDS.includes(leftId) || LOCKED_CARDS.includes(rightId))
        result.push(
          <div
            key={`resize-${leftId}-${rightId}`}
            className={`${styles.resizeBar} ${editMode && !locked ? styles.resizeBarVisible : ''}`}
            onMouseDown={editMode && !locked ? (e) => onResizeStart(e, leftId, rightId) : undefined}
          >
            <div className={styles.resizeBarLine} />
          </div>,
        )
      }
    }
    return result
  }

  return (
    <LocationViewerProvider accent={red}>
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
          onBack={handleBack}
          onShare={handleShare}
          onResetLayout={resetLayout}
          onOpenCardsMenu={() => setCardsMenuOpen(true)}
          onOpenEdit={() => setEditDialogOpen(true)}
          onOpenTheme={() => setThemeDialogOpen(true)}
          onToggleEditMode={() => setEditMode((v) => !v)}
        />

        {isPublicGuest && (
          <div className={styles.publicBanner} role="status">
            <span>Публічний світ — режим перегляду</span>
            {isAuthenticated ? (
              <Button
                size="small"
                className={styles.worldEditBtn}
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
                className={styles.worldEditBtn}
                onClick={() => navigate('/login', { state: { from: location } })}
              >
                Увійти, щоб долучитися
              </Button>
            )}
          </div>
        )}

        <main id="main-content" ref={boardRef} className={styles.board}>
          {rowIndices.map((rowIndex) => (
            <div key={rowIndex} className={styles.rowWrapper}>
              {editMode && rowIndex > 0 && (
                <div className={styles.rowControls}>
                  <span className={styles.rowLabel}>Ряд {rowIndex + 1}</span>
                  <ButtonGroup className={styles.cardsPerRowGroup}>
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
                </div>
              )}
              <div
                className={`${styles.row} ${rowIndex === 0 ? styles.rowTop : ''} ${rowIndex === 1 ? styles.rowBottom : ''}`}
              >
                {renderRow(getRowCards(rowIndex))}
              </div>
            </div>
          ))}
        </main>

        <WorldEditDialog
          open={editDialogOpen}
          onClose={() => setEditDialogOpen(false)}
          world={world}
          worldId={worldId}
        />
        <ThemeDialog
          open={themeDialogOpen}
          onClose={() => setThemeDialogOpen(false)}
          world={world}
          worldId={worldId}
        />
        <CardsMenu
          open={cardsMenuOpen}
          onClose={() => setCardsMenuOpen(false)}
          layout={layout}
          onToggle={onToggleCard}
          accentRed={red}
          accentGreen={green}
          paperStyle={themeDialogStyle(world?.theme)}
        />
      </div>
    </LocationViewerProvider>
  )
}
