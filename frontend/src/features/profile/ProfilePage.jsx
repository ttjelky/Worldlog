import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  LinearProgress,
} from '@mui/material'
import api from '../../api'
import { useAuth } from '../../authContext'
import { queryKeys } from '../../shared/api/queryKeys'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { AppPage, EmptyNote, Section, controls, paletteVars } from '../../shared/ui'
import ProfileHeader from './components/ProfileHeader'
import ProfileWorlds from './components/ProfileWorlds'
import ProfileFriends from './components/ProfileFriends'
import ProfileAccount from './components/ProfileAccount'
import { useFriendshipActions } from './useFriendshipActions'
import { useProfileEditor } from './useProfileEditor'
import styles from './ProfilePage.module.css'

// Стільки світів ще вміщається поруч із друзями
const FEW_WORLDS = 2

export default function ProfilePage() {
  const { username } = useParams()
  const { user: currentUser, updateUser, hydrating } = useAuth()
  // Поки сесія гідрується — не вирішуємо свій/чужий, щоб не миготіти.
  const authReady = !username || !hydrating
  const isOwnProfile = authReady && (!username || username === currentUser?.username)

  const {
    data: profileData,
    isLoading,
    error,
    refetch,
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
  const { data: profileWorlds = [], isLoading: worldsLoading } = useQuery({
    queryKey: queryKeys.userWorlds(username),
    queryFn: () => api.get(`/users/${username}/worlds/`).then((r) => r.data),
    enabled: !isOwnProfile && !!profileData,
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

  const friendshipActions = useFriendshipActions({
    username,
    profileId: profileData?.id,
    friendship,
    onEdit: enterEditMode,
  })

  const vars = paletteVars('ocean')

  if (isLoading || (username && hydrating)) {
    return (
      <AppPage vars={vars}>
        <LinearProgress color="inherit" aria-label="Завантаження профілю" />
      </AppPage>
    )
  }

  if (error || !profileData) {
    const notFound = error?.response?.status === 404 || !error
    return (
      <AppPage vars={vars}>
        <Section title={notFound ? 'Такого гравця немає' : 'Не вдалося завантажити профіль'}>
          <EmptyNote
            action={
              notFound ? (
                <Link to="/app/friends" className={controls.primary}>
                  Знайти гравця
                </Link>
              ) : (
                <button type="button" className={controls.primary} onClick={() => refetch()}>
                  Спробувати ще
                </button>
              )
            }
          >
            {notFound
              ? 'Можливо, імʼя змінилося або посилання неточне.'
              : 'Перевір зʼєднання і спробуй ще раз.'}
          </EmptyNote>
        </Section>
      </AppPage>
    )
  }

  return (
    <AppPage
      vars={vars}
      hero={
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
      }
    >
      {isOwnProfile ? (
        <div className={styles.columns}>
          <ProfileFriends username={profileData.username} isOwnProfile />
          <ProfileAccount username={profileData.username} email={profileData.email} />
        </div>
      ) : (
        <div className={profileWorlds.length > FEW_WORLDS ? styles.stack : styles.columns}>
          <ProfileWorlds
            worlds={profileWorlds}
            isLoading={worldsLoading}
            username={profileData.username}
          />
          <ProfileFriends username={profileData.username} />
        </div>
      )}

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
    </AppPage>
  )
}
