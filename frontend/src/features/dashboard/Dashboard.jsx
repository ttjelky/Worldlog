import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Switch,
  TextField,
  useMediaQuery,
} from '@mui/material'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import AddIcon from '@mui/icons-material/Add'
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined'
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../auth'
import { queryKeys } from '../../shared/api/queryKeys'
import { STOCK_WORLD_COVER_ITEMS, getWorldCoverUrl } from '../../shared/stockImages'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFeedback } from '../../shared/feedback/FeedbackProvider'
import { PageHero, shellStyles, heroStyles } from '../../shared/ui'
import { pickFeaturedWorld, summarizeWorlds } from './worldStats'
import { HomeWorldSection } from './components/HomeWorldSection'
import { HomeInvitesSection } from './components/HomeInvitesSection'
import { HomeFriendsSection } from './components/HomeFriendsSection'
import styles from './Dashboard.module.css'

export const emptyWorld = {
  name: '',
  description: '',
  seed: '',
  start_date: '',
  game_version: '',
  server_address: '',
  cover_image: null,
  stock_cover: '',
  is_public: false,
}

function useWorldForm(initial) {
  const [form, setForm] = useState(initial)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setBool = (k) => (_e, checked) => setForm((f) => ({ ...f, [k]: checked }))
  return { form, set, setBool, setForm }
}

export function WorldForm({ open, onClose, initial, onSubmit, submitting = false, tone }) {
  const { form, set, setBool, setForm } = useWorldForm(initial)
  const { notify } = useFeedback()

  useEffect(() => {
    if (open) setForm(initial)
  }, [open, initial, setForm])

  const handleCoverPick = (e) => {
    const file = e.target.files?.[0] || null
    e.target.value = ''
    if (!file) {
      setForm((f) => ({ ...f, cover_image: null }))
      return
    }
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення (JPG, PNG, WEBP, GIF)')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    setForm((f) => ({ ...f, cover_image: file, stock_cover: '' }))
  }

  const handleStockCoverPick = (coverId) => {
    setForm((f) => ({
      ...f,
      stock_cover: f.stock_cover === coverId ? '' : coverId,
      cover_image: null,
    }))
  }

  const selectedStockItem = STOCK_WORLD_COVER_ITEMS.find((item) => item.id === form.stock_cover)
  const effectiveTone = tone ?? 'default'
  const paperClassName =
    effectiveTone === 'myworlds'
      ? `${styles.dialogPaper} ${styles.dialogPaperMyWorlds}`
      : styles.dialogPaper
  const backdropClassName =
    effectiveTone === 'myworlds'
      ? `${styles.dialogBackdrop} ${styles.dialogBackdropMyWorlds}`
      : styles.dialogBackdrop
  // Мобільний: майже весь екран замість обрізаного вікна.
  const fullScreenXs = useMediaQuery('(max-width:480px)')
  const submit = (e) => {
    e.preventDefault()
    if (submitting) return
    const data = new FormData()
    Object.entries(form).forEach(([k, v]) => {
      if (v !== null && v !== '') data.append(k, v)
    })
    onSubmit(data)
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={fullScreenXs}
      scroll="paper"
      slotProps={{
        paper: {
          className: paperClassName,
        },
        backdrop: {
          className: backdropClassName,
        },
      }}
    >
      <form onSubmit={submit}>
        <DialogTitle className={styles.dialogTitle}>
          {initial.name ? 'Редагувати світ' : 'Новий світ'}
        </DialogTitle>
        <DialogContent className={styles.dialogContent}>
          <p className={styles.dialogDescription}>
            {initial.name
              ? 'Оновіть інформацію про свій світ.'
              : 'Створіть новий світ та почніть досліджувати.'}
          </p>
          <div className={styles.formFields}>
            <div className={styles.formRow}>
              <TextField
                label="Назва світу"
                value={form.name}
                onChange={set('name')}
                required
                className={styles.fieldName}
              />
              <TextField
                label="Дата початку"
                type="date"
                value={form.start_date}
                onChange={set('start_date')}
                InputLabelProps={{ shrink: true }}
                className={styles.fieldDate}
              />
            </div>

            <TextField
              label="Опис"
              value={form.description}
              onChange={set('description')}
              multiline
              minRows={2}
              maxRows={3}
            />

            <TextField label="Сід (seed)" value={form.seed} onChange={set('seed')} />

            <div className={styles.formRow}>
              <TextField
                label="Версія гри"
                value={form.game_version || ''}
                onChange={set('game_version')}
                placeholder="напр. 1.21.4"
                className={styles.fieldDate}
              />
              <TextField
                label="Адреса сервера"
                value={form.server_address || ''}
                onChange={set('server_address')}
                placeholder="play.example.com"
                className={styles.fieldName}
              />
            </div>

            <FormControlLabel
              className={styles.toggleRow}
              control={
                <Switch
                  checked={form.is_public}
                  onChange={setBool('is_public')}
                  className={styles.toggleSwitch}
                />
              }
              label={
                <span className={styles.toggleLabel}>
                  <span className={styles.toggleTitle}>Публічний світ</span>
                  <span className={styles.toggleHint}>
                    Публічні світи може переглядати кожен користувач (лише читання)
                  </span>
                </span>
              }
            />

            <div className={styles.orDivider} role="separator">
              <span className={styles.orDividerLine} />
              <span className={styles.orDividerLabel}>Обкладинка світу (необов&apos;язково)</span>
              <span className={styles.orDividerLine} />
            </div>

            <div className={styles.stockPickerSection}>
              <div className={styles.stockPickerHeader}>
                <span className={styles.stockPickerTitle}>Стокова обкладинка</span>
                {selectedStockItem ? (
                  <span className={styles.stockPickerSelected}>
                    <span>{selectedStockItem.label}</span>
                    <button
                      type="button"
                      className={styles.stockPickerClear}
                      onClick={() => handleStockCoverPick(selectedStockItem.id)}
                    >
                      Скинути
                    </button>
                  </span>
                ) : (
                  <span className={styles.stockPickerHint}>Оберіть готову або завантажте свою</span>
                )}
              </div>
              <div
                className={styles.stockPickerGrid}
                role="group"
                aria-label="Стокові обкладинки світу"
              >
                {STOCK_WORLD_COVER_ITEMS.map((item) => {
                  const selected = form.stock_cover === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`${styles.stockThumb} ${selected ? styles.stockThumbSelected : ''}`}
                      onClick={() => handleStockCoverPick(item.id)}
                      aria-pressed={selected}
                      aria-label={item.label}
                      title={item.label}
                    >
                      <img
                        src={item.url}
                        alt=""
                        className={styles.stockThumbImg}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className={styles.stockThumbLabel}>{item.label}</span>
                      {selected && (
                        <span className={styles.stockThumbCheck} aria-hidden="true">
                          <CheckRoundedIcon fontSize="inherit" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <label className={styles.fileDropzone} htmlFor="world-file-upload">
              <input
                id="world-file-upload"
                type="file"
                accept="image/*"
                onChange={handleCoverPick}
                className={styles.fileInputHidden}
              />
              <span className={styles.fileDropzoneIcon}>
                <UploadFileOutlinedIcon fontSize="inherit" />
              </span>
              <span className={styles.fileDropzoneText}>
                <span className={styles.fileDropzoneTitle}>
                  {form.cover_image ? form.cover_image.name : 'Або завантажити своє зображення'}
                </span>
                <span className={styles.fileDropzoneHint}>
                  {form.cover_image
                    ? 'Натисніть, щоб обрати інше зображення'
                    : 'JPG, PNG, WEBP або GIF (до 5 МБ)'}
                </span>
              </span>
            </label>
          </div>
        </DialogContent>
        <DialogActions className={styles.dialogActions}>
          <Button onClick={onClose} className={styles.dialogBtnCancel} disabled={submitting}>
            Скасувати
          </Button>
          <Button type="submit" className={styles.dialogBtnSubmit} disabled={submitting}>
            {submitting ? 'Збереження…' : 'Зберегти'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default function Dashboard() {
  useDocumentTitle('Головна')
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const { notify } = useFeedback()

  const { data: worlds = [], isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.worlds(),
    queryFn: () => api.get('/worlds/').then((r) => r.data),
  })
  const createWorld = useMutation({
    mutationFn: (data) =>
      api.post('/worlds/', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.worlds() })
      notify('Світ створено')
    },
    onError: (err) => {
      const data = err.response?.data
      const msg =
        (Array.isArray(data?.name) && data.name[0]) ||
        (Array.isArray(data?.cover_image) && data.cover_image[0]) ||
        data?.detail ||
        'Не вдалося створити світ'
      notify(msg)
    },
  })

  const { data: friendsData = [] } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
    staleTime: 30000,
    retry: 1,
  })

  const openCreate = () => {
    setOpen(true)
  }

  const displayName = user?.display_name || user?.username
  const featured = pickFeaturedWorld(worlds)
  const heroCover = getWorldCoverUrl(featured, { fallback: false })
  const { total, done, all, avg } = summarizeWorlds(worlds)
  const friendsCount = (Array.isArray(friendsData) ? friendsData : []).filter(
    (f) => f.status === 'accepted',
  ).length

  return (
    <div className={shellStyles.shell}>
      <Navbar
        activePage="home"
        onNavigate={(id) => goSection(id, navigate)}
      />

      <PageHero
        compact={!heroCover}
        title={displayName ? `Привіт, ${displayName}` : 'Головна'}
        coverUrl={heroCover}
        actions={
          <>
            <button type="button" className={heroStyles.heroBtnPrimary} onClick={openCreate}>
              <AddIcon fontSize="small" />
              Новий світ
            </button>
            <button
              type="button"
              className={heroStyles.heroBtnGlass}
              onClick={() => navigate('/app/worlds')}
            >
              <ExploreOutlinedIcon fontSize="small" />
              Усі світи ({worlds.length})
            </button>
          </>
        }
        stats={[
          { label: 'Світи', value: total },
          { label: 'Задачі', value: `${done}/${all}` },
          { label: 'Друзі', value: friendsCount },
          { label: 'Прогрес', value: `${avg}%` },
        ]}
      />

      <main id="main-content" className={shellStyles.content}>
        {isLoading && <LinearProgress className={styles.dashboardLoader} />}

        {isError && (
          <div className={styles.errorBlock}>
            <p>Не вдалося завантажити світи.</p>
            <Button variant="outlined" size="small" onClick={() => refetch()}>
              Спробувати ще
            </Button>
          </div>
        )}

        {!isLoading && !isError && (
          <div className={styles.bentoGrid}>
            <div className={styles.bentoMain}>
              <HomeWorldSection
                worlds={worlds}
                onOpenWorlds={() => navigate('/app/worlds')}
                onCreate={openCreate}
              />
            </div>
            <aside className={styles.bentoAside} aria-label="Запрошення та друзі">
              <HomeInvitesSection />
              <HomeFriendsSection />
            </aside>
          </div>
        )}
      </main>

      <WorldForm
        open={open}
        onClose={() => !createWorld.isPending && setOpen(false)}
        initial={emptyWorld}
        submitting={createWorld.isPending}
        onSubmit={(data) =>
          createWorld
            .mutateAsync(data)
            .then(() => setOpen(false))
            .catch(() => {})
        }
      />
    </div>
  )
}
