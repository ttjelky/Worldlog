import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import Globe from '@mui/icons-material/PublicOutlined'
import Group from '@mui/icons-material/GroupOutlined'
import WorldCard, { WorldGrid } from '../../shared/components/WorldCard/WorldCard'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { AppPage, EmptyNote, Section, controls, paletteVars, themeVars } from '../../shared/ui'
import { getLastWorldId } from '../../shared/utils/lastWorld'
import { getWorldTheme } from '../world/themes'
import { AccessRequests } from './components/AccessRequests'
import { CurrentWorld, CurrentWorldSkeleton, FirstWorld } from './components/CurrentWorld'
import NewWorldTile from './components/NewWorldTile'
import WorldsToolbar from './components/WorldsToolbar'
import WorldForm from './components/WorldForm'
import { pickCurrentWorld, selectWorlds } from './worldsList'

// Поки світів кілька, їх видно всі одразу і шукати нічого
const TOOLS_FROM = 5

export default function WorldsPage() {
  useDocumentTitle('Світи')
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useFeedback()
  // Форма живе в адресі, щоб її можна було відкрити з пошуку будь-де
  const [params, setParams] = useSearchParams()
  const formOpen = params.get('new') === '1'
  const setFormOpen = (open) => setParams(open ? { new: '1' } : {}, { replace: true })
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')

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
    onSuccess: ({ data }) => {
      qc.invalidateQueries({ queryKey: queryKeys.worlds() })
      setFormOpen(false)
      notify('Світ створено')
      navigate(`/app/worlds/${data.id}`)
    },
    onError: (err) => {
      const data = err.response?.data
      notify(
        data?.name?.[0] || data?.cover_image?.[0] || data?.detail || 'Не вдалося створити світ',
      )
    },
  })

  const current = useMemo(
    () => pickCurrentWorld(worlds, getLastWorldId(user?.id)),
    [worlds, user?.id],
  )
  const searching = search.trim() !== ''
  const visible = useMemo(() => {
    const list = selectWorlds(worlds, { search, sort })
    return searching ? list : list.filter((w) => w.id !== current?.id)
  }, [worlds, search, sort, searching, current])
  const mine = visible.filter((w) => w.owner === user?.id)
  const shared = visible.filter((w) => w.owner !== user?.id)

  let hero = null
  if (isLoading) hero = <CurrentWorldSkeleton />
  else if (current) hero = <CurrentWorld world={current} />
  else if (!isError) hero = <FirstWorld onCreate={() => setFormOpen(true)} />

  const vars = current
    ? themeVars(getWorldTheme(current.theme))
    : isError || isLoading
      ? paletteVars('moss')
      : themeVars(getWorldTheme('skies'))

  return (
    <AppPage vars={vars} hero={hero}>
      {isError && (
        <EmptyNote
          action={
            <button type="button" className={controls.primary} onClick={() => refetch()}>
              Спробувати ще
            </button>
          }
        >
          Не вдалося завантажити світи.
        </EmptyNote>
      )}

      {current && (
        <Section
          icon={Globe}
          title={searching ? 'Знайдені світи' : 'Інші світи'}
          actions={
            worlds.length >= TOOLS_FROM && (
              <WorldsToolbar search={search} onSearch={setSearch} sort={sort} onSort={setSort} />
            )
          }
        >
          {searching && mine.length === 0 ? (
            <EmptyNote>Серед твоїх світів такого немає.</EmptyNote>
          ) : (
            <WorldGrid fill={!searching}>
              {!searching && <NewWorldTile onClick={() => setFormOpen(true)} />}
              {mine.map((w) => (
                <WorldCard key={w.id} world={w} />
              ))}
            </WorldGrid>
          )}
        </Section>
      )}

      {shared.length > 0 && (
        <Section icon={Group} title="Спільні світи">
          <WorldGrid fill={!searching}>
            {shared.map((w) => (
              <WorldCard key={w.id} world={w} showOwner />
            ))}
          </WorldGrid>
        </Section>
      )}

      {!isLoading && !isError && <AccessRequests />}

      {formOpen && (
        <WorldForm
          accent={vars['--page-accent']}
          onClose={() => setFormOpen(false)}
          submitting={createWorld.isPending}
          onSubmit={createWorld.mutate}
        />
      )}
    </AppPage>
  )
}
