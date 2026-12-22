import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import DashboardCustomizeOutlinedIcon from '@mui/icons-material/DashboardCustomizeOutlined'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined'
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { STOCK_WORLD_COVER_ITEMS, stockCoverByKey } from '../../shared/stockImages'
import { useUndo } from '../../shared/undo/undoContext'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import ThemeSelector from '../../shared/components/ThemeSelector/ThemeSelector'
import { CardsPanel } from './components/CardsMenu/CardsMenu'
import sharedStyles from './components/shared/section.module.css'
import WorldCoverPanel from './WorldCoverPanel'
import WorldGeneralPanel from './WorldGeneralPanel'
import styles from './WorldEditDialog.module.css'
import { DEFAULT_THEME_ID, getWorldTheme, themeDialogStyle } from './themes'

const MAX_COVER_BYTES = 5 * 1024 * 1024

function buildInitialForm(world) {
  return {
    name: world?.name || '',
    description: world?.description || '',
    seed: world?.seed || '',
    start_date: world?.start_date || '',
    game_version: world?.game_version || '',
    server_address: world?.server_address || '',
    is_public: Boolean(world?.is_public),
    theme: world?.theme || DEFAULT_THEME_ID,
    stock_cover: world?.stock_cover || '',
  }
}

export default function WorldEditDialog({
  open,
  onClose,
  world,
  worldId,
  layout,
  onToggleCard,
  editMode,
  onToggleEditMode,
  onResetLayout,
  accentRed,
  accentGreen,
  onPreviewTheme,
}) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { notify } = useFeedback()
  const { deleteWorld } = useUndo()
  const tabRefs = useRef({})

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [tab, setTab] = useState('general')
  const [form, setForm] = useState(() => buildInitialForm(world))
  const [coverFile, setCoverFile] = useState(null)
  const [coverRemoved, setCoverRemoved] = useState(false)
  const [dragOverCover, setDragOverCover] = useState(false)

  const coverPreviewUrl = useMemo(
    () => (coverFile ? URL.createObjectURL(coverFile) : null),
    [coverFile],
  )

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl)
    }
  }, [coverPreviewUrl])

  useEffect(() => {
    if (open && world) {
      setTab('general')
      setForm(buildInitialForm(world))
      setCoverFile(null)
      setCoverRemoved(false)
      setDragOverCover(false)
    }
  }, [open, world])

  useEffect(() => {
    if (!open) {
      onPreviewTheme?.(null)
    }
  }, [open, onPreviewTheme])

  useEffect(() => {
    return () => {
      onPreviewTheme?.(null)
    }
  }, [onPreviewTheme])

  const navItems = useMemo(() => {
    const items = [
      { id: 'general', label: 'Основне', icon: <TuneOutlinedIcon fontSize="small" /> },
      { id: 'theme', label: 'Тема', icon: <PaletteOutlinedIcon fontSize="small" /> },
      { id: 'cover', label: 'Обкладинка', icon: <ImageOutlinedIcon fontSize="small" /> },
    ]
    if (layout && onToggleCard) {
      items.push({
        id: 'cards',
        label: 'Сітка й картки',
        icon: <DashboardCustomizeOutlinedIcon fontSize="small" />,
      })
    }
    return items
  }, [layout, onToggleCard])

  const initialForm = useMemo(() => buildInitialForm(world), [world])

  const isGeneralDirty =
    form.name !== initialForm.name ||
    form.description !== initialForm.description ||
    form.seed !== initialForm.seed ||
    form.start_date !== initialForm.start_date ||
    form.game_version !== initialForm.game_version ||
    form.server_address !== initialForm.server_address ||
    form.is_public !== initialForm.is_public

  const isThemeDirty = form.theme !== initialForm.theme
  const isCoverDirty =
    Boolean(coverFile) || coverRemoved || form.stock_cover !== initialForm.stock_cover

  const isDirty = isGeneralDirty || isThemeDirty || isCoverDirty

  const handleClose = useCallback(() => {
    onPreviewTheme?.(null)
    onClose()
  }, [onClose, onPreviewTheme])

  const handleThemeChange = (nextTheme) => {
    setForm((f) => ({ ...f, theme: nextTheme }))
    onPreviewTheme?.(nextTheme)
  }

  const handleCoverFileSelect = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення (JPG, PNG, WEBP або GIF)')
      return
    }
    if (file.size > MAX_COVER_BYTES) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    setCoverFile(file)
    setCoverRemoved(false)
    setForm((f) => ({ ...f, stock_cover: '' }))
  }

  const handleStockCoverPick = (stockId) => {
    setCoverFile(null)
    setCoverRemoved(false)
    setForm((f) => ({
      ...f,
      stock_cover: f.stock_cover === stockId ? '' : stockId,
    }))
  }

  const handleRemoveCover = () => {
    setCoverFile(null)
    setCoverRemoved(true)
    setForm((f) => ({ ...f, stock_cover: '' }))
  }

  const updateMutation = useMutation({
    mutationFn: () => {
      if (coverFile) {
        const fd = new FormData()
        fd.append('name', form.name)
        fd.append('description', form.description)
        fd.append('seed', form.seed)
        fd.append('start_date', form.start_date || '')
        fd.append('game_version', form.game_version)
        fd.append('server_address', form.server_address)
        fd.append('is_public', String(Boolean(form.is_public)))
        fd.append('theme', form.theme)
        fd.append('stock_cover', '')
        fd.append('cover_image', coverFile)
        return api.patch(`/worlds/${worldId}/`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      }

      const payload = {
        name: form.name,
        description: form.description,
        seed: form.seed,
        // Порожній рядок дати DRF відхиляє 400-м; порожнє поле — це null
        start_date: form.start_date || null,
        game_version: form.game_version,
        server_address: form.server_address,
        is_public: Boolean(form.is_public),
        theme: form.theme,
      }

      if (coverRemoved) {
        payload.cover_image = null
        payload.stock_cover = ''
      } else if (form.stock_cover !== initialForm.stock_cover) {
        payload.stock_cover = form.stock_cover
      }

      return api.patch(`/worlds/${worldId}/`, payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.worlds() })
      onPreviewTheme?.(null)
      notify('Налаштування світу збережено')
      onClose()
    },
    onError: (err) => {
      notify(err.response?.data?.detail || 'Не вдалося оновити світ')
    },
  })

  const submit = (e) => {
    e.preventDefault()
    if (updateMutation.isPending || !isDirty) return
    if (!form.name.trim()) {
      setTab('general')
      notify('Вкажи назву світу')
      return
    }
    updateMutation.mutate()
  }

  const selectTab = (nextId) => {
    setTab(nextId)
    tabRefs.current[nextId]?.scrollIntoView?.({
      block: 'nearest',
      inline: 'nearest',
    })
  }

  const handleTabKeyDown = (e, index) => {
    let nextIndex = null
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      nextIndex = (index + 1) % navItems.length
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + navItems.length) % navItems.length
    } else if (e.key === 'Home') {
      nextIndex = 0
    } else if (e.key === 'End') {
      nextIndex = navItems.length - 1
    }
    if (nextIndex === null) return
    e.preventDefault()
    const nextItem = navItems[nextIndex]
    selectTab(nextItem.id)
    tabRefs.current[nextItem.id]?.focus()
  }

  const activeThemeObj = getWorldTheme(form.theme || world?.theme)
  const paperStyle = themeDialogStyle(activeThemeObj.id)

  // Поточне прев'ю обкладинки у вкладці «Обкладинка»
  const resolvedCover = (() => {
    if (coverFile && coverPreviewUrl) {
      return { url: coverPreviewUrl, label: `Новий файл: ${coverFile.name}` }
    }
    if (coverRemoved) return null
    if (form.stock_cover) {
      const stockItem = STOCK_WORLD_COVER_ITEMS.find((i) => i.id === form.stock_cover)
      const url = stockCoverByKey(form.stock_cover)
      if (url) return { url, label: `Стокова: ${stockItem?.label || form.stock_cover}` }
    }
    if (world?.cover_image_url) {
      return { url: world.cover_image_url, label: 'Завантажена обкладинка' }
    }
    return null
  })()

  const dirtyByTab = {
    general: isGeneralDirty,
    theme: isThemeDirty,
    cover: isCoverDirty,
    cards: false,
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: { className: styles.paper, style: paperStyle },
          backdrop: { className: tab === 'theme' ? styles.backdropSoft : undefined },
        }}
      >
        <form onSubmit={submit} className={styles.formShell} noValidate>
          <div className={styles.header}>
            <div className={styles.headerTitleGroup}>
              <div className={styles.headerTitleRow}>
                <h2 className={styles.title}>Налаштування світу</h2>
                {isDirty && (
                  <span className={styles.dirtyBadge} role="status">
                    <span className={styles.dirtyDot} aria-hidden="true" />
                    Незбережені зміни
                  </span>
                )}
              </div>
              {world?.name && <p className={styles.subtitle}>{world.name}</p>}
            </div>
            <IconButton
              type="button"
              className={styles.closeBtn}
              onClick={handleClose}
              aria-label="Закрити налаштування"
            >
              <CloseRoundedIcon />
            </IconButton>
          </div>

          <div className={styles.body}>
            <div className={styles.sidebar} role="tablist" aria-label="Розділи налаштувань світу">
              {navItems.map((item, index) => {
                const isActive = tab === item.id
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      tabRefs.current[item.id] = el
                    }}
                    id={`world-settings-tab-${item.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    tabIndex={isActive ? 0 : -1}
                    className={styles.navTab}
                    onClick={() => selectTab(item.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    <span className={styles.navIcon} aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className={styles.navLabel}>{item.label}</span>
                    {dirtyByTab[item.id] && <span className={styles.navDot} aria-hidden="true" />}
                  </button>
                )
              })}
            </div>

            <div
              className={styles.panelScroll}
              role="tabpanel"
              aria-labelledby={`world-settings-tab-${tab}`}
            >
              {tab === 'general' && (
                <WorldGeneralPanel
                  form={form}
                  setForm={setForm}
                  saving={updateMutation.isPending}
                  onRequestDelete={() => setConfirmDelete(true)}
                />
              )}

              {tab === 'theme' && (
                <div className={styles.panelInner}>
                  <ThemeSelector
                    value={form.theme}
                    onChange={handleThemeChange}
                    worldName={form.name || world?.name}
                    currentSavedTheme={initialForm.theme}
                  />
                </div>
              )}

              {tab === 'cover' && (
                <WorldCoverPanel
                  coverAlt={form.name || world?.name || 'Обкладинка світу'}
                  resolvedCover={resolvedCover}
                  coverFile={coverFile}
                  selectedStockId={!coverFile && !coverRemoved ? form.stock_cover : null}
                  dragOver={dragOverCover}
                  setDragOver={setDragOverCover}
                  onFileSelect={handleCoverFileSelect}
                  onStockPick={handleStockCoverPick}
                  onRemove={handleRemoveCover}
                />
              )}

              {tab === 'cards' && layout && onToggleCard && (
                <div className={styles.panelInner}>
                  <CardsPanel
                    world={world}
                    layout={layout}
                    onToggle={onToggleCard}
                    editMode={editMode}
                    onToggleEditMode={
                      onToggleEditMode
                        ? () => {
                            onToggleEditMode()
                            handleClose()
                          }
                        : undefined
                    }
                    onResetLayout={onResetLayout}
                    accentRed={activeThemeObj.accentRed || accentRed}
                    accentGreen={activeThemeObj.accentGreen || accentGreen}
                  />
                </div>
              )}
            </div>
          </div>

          <div className={styles.floatingActions}>
            {tab === 'cards' && !isDirty ? (
              <Button type="button" onClick={handleClose} className={styles.btnSubmit}>
                Готово
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  onClick={handleClose}
                  className={styles.btnCancel}
                  disabled={updateMutation.isPending}
                >
                  Скасувати
                </Button>
                <Button
                  type="submit"
                  className={styles.btnSubmit}
                  disabled={!isDirty || updateMutation.isPending}
                >
                  {updateMutation.isPending ? 'Збереження…' : 'Зберегти'}
                </Button>
              </>
            )}
          </div>
        </form>
      </Dialog>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        maxWidth="xs"
        slotProps={{ paper: { className: sharedStyles.dialogPaper, style: paperStyle } }}
      >
        <DialogTitle>Видалити світ?</DialogTitle>
        <DialogContent>
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            Світ <strong>{world?.name}</strong> та всі його записи (локації, персонажі, історія,
            задачі, вікі) буде видалено.
          </p>
        </DialogContent>
        <DialogActions className={sharedStyles.dialogActions}>
          <Button onClick={() => setConfirmDelete(false)} className={sharedStyles.dialogBtnCancel}>
            Скасувати
          </Button>
          <Button
            onClick={() => {
              setConfirmDelete(false)
              handleClose()
              deleteWorld({ id: worldId, name: world?.name })
              navigate('/app')
            }}
            className={styles.dangerBtnConfirm}
          >
            Видалити світ
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
