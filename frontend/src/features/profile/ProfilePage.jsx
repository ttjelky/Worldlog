import { useMemo, useCallback, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import Navbar from '../../shared/components/Navbar/Navbar'
import { goSection } from '../../shared/utils/navigation'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { shellStyles } from '../../shared/ui'
import ProfileHeader from './components/ProfileHeader'
import ProfileStats from './components/ProfileStats'
import ProfileWorlds from './components/ProfileWorlds'
import ProfileFriends from './components/ProfileFriends'
import ProfileMutual from './components/ProfileMutual'
import ProfileQuickActions from './components/ProfileQuickActions'
import ProfileAccount from './components/ProfileAccount'
import ProfileAbout from './components/ProfileAbout'
import ProfileSkeleton from './components/ProfileSkeleton'
import { useFriendshipActions } from './useFriendshipActions'
import { useProfileEditor } from './useProfileEditor'
import styles from './ProfilePage.module.css'

export default function ProfilePage() {
  const { username } = useParams()
  const location = useLocation()
  const { user: currentUser, updateUser, hydrating } = useAuth()
  const navigate = useNavigate()
  // Поки сесія гідрується — не вирішуємо свій/чужий, щоб не миготіти.
  const authReady = !username || !hydrating
  const isOwnProfile = authReady && (!username || username === currentUser?.username)

  const {
    data: profileData,
    isLoading,
    error,
  } = useQuery({
    queryKey: isOwnProfile ? queryKeys.me() : queryKeys.userProfile(username),
    queryFn: () =>
      isOwnProfile
        ? api.get('/me/').then((r) => r.data)
        : api.get(`/users/${username}/`).then((r) => r.data),
    enabled: isOwnProfile ? !!currentUser : !!username && authReady,
  })

  const profileName = isOwnProfile ? currentUser?.username : username
  useDocumentTitle(profileName ? `Профіль @${profileName}` : 'Профіль')
  const { data: profileWorlds = [] } = useQuery({
    queryKey: queryKeys.userWorlds(profileName),
    queryFn: () => api.get(`/users/${profileName}/worlds/`).then((r) => r.data),
    enabled: !!profileName && (!!profileData || isOwnProfile),
    staleTime: 30000,
  })

  const {
    isEditing,
    editForm,
    hasChanges,
    avatarPreview,
    avatarRemoved,
    coverPreview,
    coverRemoved,
    showConfirm,
    confirmDiscard,
    cancelDiscard,
    enterEditMode,
    handleCancel,
    handleEditChange,
    handleAvatarSelect,
    handleAvatarRemove,
    handleCoverSelect,
    handleCoverRemove,
    saveProfile,
  } = useProfileEditor({ profileData, username, updateUser })

  const friendship = useMemo(() => profileData?.friendship || null, [profileData])

  const scrollToSection = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  useEffect(() => {
    if (location.hash && profileData) {
      const targetId = location.hash.slice(1)
      if (targetId) {
        requestAnimationFrame(() => scrollToSection(targetId))
      }
    }
  }, [location.hash, profileData, scrollToSection])

  const friendshipActions = useFriendshipActions({
    username,
    profileId: profileData?.id,
    friendship,
    onEdit: enterEditMode,
  })

  if (isLoading || (username && hydrating)) {
    return (
      <div className={shellStyles.shell}>
        <Navbar activePage="profile" onNavigate={(id) => goSection(id, navigate)} />
        <div className={styles.heroBand} />
        <div className={styles.page}>
          <ProfileSkeleton />
        </div>
      </div>
    )
  }

  if (error || !profileData) {
    const status = error?.response?.status
    const notFound = status === 404 || (!error && !profileData)
    return (
      <div className={shellStyles.shell}>
        <Navbar activePage="profile" onNavigate={(id) => goSection(id, navigate)} />
        <div className={styles.heroBand} />
        <div className={styles.page}>
          <div className={styles.errorState}>
            <h2 className={styles.errorTitle}>
              {notFound ? 'Профіль не знайдено' : 'Не вдалося завантажити профіль'}
            </h2>
            <p className={styles.errorText}>
              {notFound
                ? 'Користувача з таким іменем не існує.'
                : 'Сталася помилка мережі або сервера. Перевір зʼєднання і спробуй ще раз.'}
            </p>
            {!notFound && (
              <Button className={styles.errorBackBtn} onClick={() => window.location.reload()}>
                Спробувати ще
              </Button>
            )}
            <Button
              className={styles.errorBackBtn}
              onClick={() => navigate('/app')}
              variant={notFound ? undefined : 'text'}
            >
              На головну
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={shellStyles.shell}>
      <Navbar activePage="profile" onNavigate={(id) => goSection(id, navigate)} />
      <div className={styles.heroBand} aria-hidden="true" />

      <main id="main-content" className={styles.page}>
        <ProfileHeader
          profile={profileData}
          isOwnProfile={isOwnProfile}
          friendship={friendship}
          actions={friendshipActions}
          isEditing={isEditing}
          editForm={editForm}
          onEditChange={handleEditChange}
          onSave={() => saveProfile.mutate()}
          onCancel={handleCancel}
          savePending={saveProfile.isPending}
          canSave={hasChanges}
          avatarPreview={avatarPreview}
          avatarRemoved={avatarRemoved}
          onAvatarSelect={handleAvatarSelect}
          onAvatarRemove={handleAvatarRemove}
          coverPreview={coverPreview}
          coverRemoved={coverRemoved}
          onCoverSelect={handleCoverSelect}
          onCoverRemove={handleCoverRemove}
        />

        <div className={styles.profileGrid}>
          <div className={styles.profileMain}>
            {!isOwnProfile && (
              <ProfileMutual
                username={profileData.username}
                theirWorlds={profileWorlds}
                sharedWorlds={profileData.shared_worlds}
              />
            )}

            <ProfileWorlds
              worlds={profileWorlds}
              isOwnProfile={isOwnProfile}
              username={profileData.username}
            />

            <ProfileFriends username={profileData.username} isOwnProfile={isOwnProfile} />
          </div>

          <aside className={styles.profileAside} aria-label="Статистика та інформація профілю">
            <ProfileStats
              worldsCount={profileData.worlds_count ?? 0}
              friendsCount={profileData.friends_count ?? 0}
              onWorldsClick={() => scrollToSection('profile-worlds')}
              onFriendsClick={() => {
                if (isOwnProfile) navigate('/app/friends')
                else scrollToSection('profile-friends')
              }}
            />

            {isOwnProfile && <ProfileQuickActions />}

            <ProfileAbout profile={profileData} isOwnProfile={isOwnProfile} />

            {isOwnProfile && <ProfileAccount username={profileData.username} />}
          </aside>
        </div>
      </main>

      {/* useBlocker тут не працює: застосунок на BrowserRouter, а не data-роутері.
          Тому діалог підтвердження — лише для кнопки «Скасувати»;
          закриття вкладки ловить beforeunload вище. */}
      <Dialog
        open={showConfirm}
        onClose={cancelDiscard}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { className: styles.confirmPaper } }}
      >
        <DialogTitle className={styles.confirmTitle}>Є незбережені зміни</DialogTitle>
        <DialogContent>
          <p className={styles.confirmText}>Вийти без збереження?</p>
        </DialogContent>
        <DialogActions className={styles.confirmActions}>
          <Button onClick={cancelDiscard} className={styles.confirmCancelBtn}>
            Залишитися
          </Button>
          <Button onClick={confirmDiscard} className={styles.confirmDiscardBtn}>
            Вийти
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
