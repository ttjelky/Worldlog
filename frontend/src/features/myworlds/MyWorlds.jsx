import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { LinearProgress } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ClearIcon from '@mui/icons-material/Clear'
import SearchIcon from '@mui/icons-material/Search'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import { plural } from '../../shared/utils/plural'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import { Globe, Group } from '../../shared/components/PixelIcon/icons'
import {
  EmptyState,
  PageHero,
  SectionHeader,
  SegmentedPills,
  TonalCard,
  heroStyles,
  shellStyles,
} from '../../shared/ui'
import WorldCard from '../../shared/components/WorldCard/WorldCard'
import { getCompletionPercent } from '../../shared/components/WorldCard/completion'
import { getWorldTheme } from '../world/themes'
import WorldForm from '../dashboard/components/WorldForm'
import { emptyWorld } from '../dashboard/components/worldFormState'
import styles from './MyWorlds.module.css'

const SORT_OPTIONS = [
  { value: 'created_desc', label: 'Спочатку нові' },
  { value: 'created_asc', label: 'Спочатку старі' },
  { value: 'name_asc', label: 'Назва А→Я' },
  { value: 'name_desc', label: 'Назва Я→А' },
  { value: 'progress', label: 'За прогресом' },
]

const FILTER_OPTIONS = [
  { value: 'all', label: 'Всі' },
  { value: 'public', label: 'Публічні' },
  { value: 'private', label: 'Приватні' },
]

function WorldListRow({ world, onOpen }) {
  const theme = getWorldTheme(world.theme)
  const percent = getCompletionPercent(world)
  return (
    <button type="button" className={styles.listRow} onClick={onOpen}>
      <span
        className={styles.listBiomeDot}
        style={{ background: theme.cover }}
        aria-hidden="true"
      />
      <span className={styles.listMain}>
        <span className={styles.listTitle}>{world.name}</span>
        {world.description && <span className={styles.listDesc}>{world.description}</span>}
      </span>
      <span className={styles.listBadge}>
        {world.is_public ? 'Публічний' : 'Приватний'}
      </span>
      {world.game_version && (
        <span className={styles.listVersion}>{world.game_version}</span>
      )}
      <span className={styles.listProgress}>{percent}%</span>
    </button>
  )
}

export default function MyWorlds() {
  useDocumentTitle('Мої світи')
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const { notify } = useFeedback()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('created_desc')
  const [filterBy, setFilterBy] = useState('all')
  const [viewMode, setViewMode] = useState('grid')

  const {
    data: worlds = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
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

  const filtered = useMemo(() => {
    let list = [...worlds]
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (w) =>
          (w.name || '').toLowerCase().includes(q) ||
          (w.description || '').toLowerCase().includes(q) ||
          (w.seed || '').toLowerCase().includes(q),
      )
    }
    if (filterBy === 'public') list = list.filter((w) => w.is_public)
    if (filterBy === 'private') list = list.filter((w) => !w.is_public)

    const pct = (w) => (w.todos_count ? w.todos_done / w.todos_count : 0)
    const sorters = {
      created_desc: (a, b) => (b.created_at || '').localeCompare(a.created_at || ''),
      created_asc: (a, b) => (a.created_at || '').localeCompare(b.created_at || ''),
      name_asc: (a, b) => (a.name || '').localeCompare(b.name || '', 'uk'),
      name_desc: (a, b) => (b.name || '').localeCompare(a.name || '', 'uk'),
      progress: (a, b) => pct(b) - pct(a),
    }
    return list.sort(sorters[sortBy] || sorters.created_desc)
  }, [worlds, search, filterBy, sortBy])

  const myWorlds = useMemo(
    () => filtered.filter((w) => w.owner === currentUser?.id),
    [filtered, currentUser],
  )
  const sharedWorlds = useMemo(
    () => filtered.filter((w) => w.owner !== currentUser?.id),
    [filtered, currentUser],
  )

  const hasActiveFilters = search.trim() !== '' || sortBy !== 'created_desc' || filterBy !== 'all'
  const resetFilters = () => {
    setSearch('')
    setSortBy('created_desc')
    setFilterBy('all')
  }

  return (
    <div className={shellStyles.shell}>
      <Navbar
        activePage="worlds"
        onNavigate={(id) => goSection(id, navigate)}
      />

      <PageHero
        compact
        title="Мої світи"
        actions={
          <button
            type="button"
            className={heroStyles.heroBtnPrimary}
            onClick={() => setOpen(true)}
          >
            <AddIcon fontSize="small" />
            Новий світ
          </button>
        }
      />

      <main id="main-content" className={shellStyles.content}>
        <div className={styles.toolbarCard}>
          <label className={styles.searchPill}>
            <SearchIcon className={styles.controlIcon} fontSize="small" />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Шукати за назвою, описом або сідом…"
              aria-label="Пошук світів"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => setSearch('')}
                aria-label="Очистити фільтр"
              >
                <ClearIcon fontSize="small" />
              </button>
            )}
          </label>

          <SegmentedPills
            options={FILTER_OPTIONS}
            value={filterBy}
            onChange={setFilterBy}
            ariaLabel="Фільтр видимості"
          />

          <select
            className={styles.sortSelect}
            aria-label="Сортування світів"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <div className={styles.viewToggle} role="group" aria-label="Режим відображення">
            <button
              type="button"
              className={`${styles.viewBtn} ${viewMode === 'grid' ? styles.viewBtnActive : ''}`}
              onClick={() => setViewMode('grid')}
              aria-label="Сітка"
              title="Сітка"
            >
              <GridViewRoundedIcon fontSize="small" />
            </button>
            <button
              type="button"
              className={`${styles.viewBtn} ${viewMode === 'list' ? styles.viewBtnActive : ''}`}
              onClick={() => setViewMode('list')}
              aria-label="Список"
              title="Список"
            >
              <ViewListRoundedIcon fontSize="small" />
            </button>
          </div>

          {hasActiveFilters && (
            <button type="button" className={styles.resetBtn} onClick={resetFilters}>
              Скинути
            </button>
          )}
        </div>

        <div className={styles.statsBar}>
          <span className={styles.statsText}>
            Показано {filtered.length} {plural(filtered.length, ['світ', 'світи', 'світів'])}
          </span>
        </div>

        {isLoading && <LinearProgress className={styles.loader} />}

        {!isLoading && isError && (
          <TonalCard className={styles.sectionCard}>
            <EmptyState
              message="Не вдалося завантажити світи."
              action={
                <button type="button" className={styles.resetBtn} onClick={() => refetch()}>
                  Спробувати ще
                </button>
              }
            />
          </TonalCard>
        )}

        {!isLoading && !isError && (
          <div className={styles.sectionsStack}>
            <TonalCard className={styles.sectionCard}>
              <SectionHeader
                icon={Globe}
                title="Створені мною"
                count={myWorlds.length}
                actions={
                  <button
                    type="button"
                    className={styles.circleAddBtn}
                    onClick={() => setOpen(true)}
                    aria-label="Створити світ"
                    title="Створити світ"
                  >
                    <AddIcon fontSize="small" />
                  </button>
                }
              />

              {myWorlds.length === 0 ? (
                <EmptyState
                  message={
                    hasActiveFilters
                      ? 'За цими фільтрами світів не знайдено.'
                      : 'Ще немає жодного світу. Створи перший!'
                  }
                  action={
                    hasActiveFilters ? (
                      <button type="button" className={styles.resetBtn} onClick={resetFilters}>
                        Скинути фільтри
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={styles.primaryPillBtn}
                        onClick={() => setOpen(true)}
                      >
                        <AddIcon fontSize="small" />
                        Створити світ
                      </button>
                    )
                  }
                />
              ) : viewMode === 'grid' ? (
                <div className={styles.grid}>
                  {myWorlds.map((w, i) => (
                    <WorldCard key={w.id} world={w} index={i} />
                  ))}
                </div>
              ) : (
                <div className={styles.listStack}>
                  {myWorlds.map((w) => (
                    <WorldListRow
                      key={w.id}
                      world={w}
                      onOpen={() => navigate(`/app/worlds/${w.id}`)}
                    />
                  ))}
                </div>
              )}
            </TonalCard>

            <TonalCard className={styles.sectionCard}>
              <SectionHeader
                icon={Group}
                title="Наданий доступ"
                count={sharedWorlds.length}
              />

              {sharedWorlds.length === 0 ? (
                <EmptyState message="Ніхто ще не надав тобі доступ до свого світу." />
              ) : viewMode === 'grid' ? (
                <div className={styles.grid}>
                  {sharedWorlds.map((w, i) => (
                    <WorldCard key={w.id} world={w} index={i} />
                  ))}
                </div>
              ) : (
                <div className={styles.listStack}>
                  {sharedWorlds.map((w) => (
                    <WorldListRow
                      key={w.id}
                      world={w}
                      onOpen={() => navigate(`/app/worlds/${w.id}`)}
                    />
                  ))}
                </div>
              )}
            </TonalCard>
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
