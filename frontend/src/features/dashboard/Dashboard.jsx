import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, LinearProgress } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import { getWorldCoverUrl } from '../../shared/stockImages'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import { PageHero, shellStyles, heroStyles } from '../../shared/ui'
import { pickFeaturedWorld, summarizeWorlds } from './worldStats'
import { HomeWorldSection } from './components/HomeWorldSection'
import { HomeInvitesSection } from './components/HomeInvitesSection'
import { HomeFriendsSection } from './components/HomeFriendsSection'
import styles from './Dashboard.module.css'
import { emptyWorld } from './components/worldFormState'
import WorldForm from './components/WorldForm'

export default function Dashboard() {
  useDocumentTitle('Головна')
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const { notify } = useFeedback()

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
