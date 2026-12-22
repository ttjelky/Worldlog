import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, LinearProgress } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import { HomeWorldSection } from './components/HomeWorldSection'
import { HomeInvitesSection } from './components/HomeInvitesSection'
import { HomeFriendsSection } from './components/HomeFriendsSection'
import { HomeStats } from './components/HomeStats'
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

  const openCreate = () => {
    setOpen(true)
  }

  const displayName = user?.display_name || user?.username

  return (
    <div className={styles.appShell}>
      <Navbar
        activePage="home"
        logoSrc="/worldlog-logo-purple.png"
        onNavigate={(id) => goSection(id, navigate)}
      />

      <main id="main-content" className={styles.page}>
        <section className={styles.heroBanner}>
          <div className={styles.heroBannerText}>
            <p className={styles.heroGreeting}>WorldLog · Панель мандрівника</p>
            <h1 className={styles.heroTitle}>
              {displayName ? `З поверненням, ${displayName}` : 'Головна сторінка'}
            </h1>
            <p className={styles.heroLead}>
              Керуй своїми світами, відстежуй прогрес задач і координуй команду в одному місці.
            </p>
          </div>
          <div className={styles.heroActions}>
            <button type="button" className={styles.heroPrimaryBtn} onClick={openCreate}>
              <AddIcon fontSize="small" />
              Новий світ
            </button>
            <button
              type="button"
              className={styles.heroSecondaryBtn}
              onClick={() => navigate('/app/worlds')}
            >
              <ExploreOutlinedIcon fontSize="small" />
              Усі світи ({worlds.length})
            </button>
          </div>
        </section>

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
              <HomeStats worlds={worlds} />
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
