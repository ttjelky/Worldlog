import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import api from '../../api'
import { queryKeys } from '../../shared/api/queryKeys'
import { useFeedback } from '../../shared/feedback/feedbackContext'
import { useUnsavedChangesWarning } from './useUnsavedChangesWarning'

// Режим редагування профілю: форма, аватар, обкладинка й збереження.
export function useProfileEditor({ profileData, username, updateUser }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [isEditing, setIsEditing] = useState(false)
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarRemoved, setAvatarRemoved] = useState(false)
  const avatarUrlRef = useRef(null)
  const [coverPreview, setCoverPreview] = useState(null)
  const [coverFile, setCoverFile] = useState(null)
  const [coverRemoved, setCoverRemoved] = useState(false)
  const coverUrlRef = useRef(null)

  const [editForm, setEditForm] = useState({
    username: '',
    display_name: '',
    bio: '',
    errors: {},
  })

  const initialFormRef = useRef(null)

  const hasChanges = useMemo(() => {
    if (!initialFormRef.current || !isEditing) return false
    const init = initialFormRef.current
    return (
      editForm.username !== init.username ||
      editForm.display_name !== init.display_name ||
      editForm.bio !== init.bio ||
      avatarFile !== null ||
      (avatarRemoved && Boolean(profileData?.avatar_url)) ||
      coverFile !== null ||
      (coverRemoved && Boolean(profileData?.cover_url))
    )
  }, [
    editForm.username,
    editForm.display_name,
    editForm.bio,
    avatarFile,
    avatarRemoved,
    coverFile,
    coverRemoved,
    profileData?.avatar_url,
    profileData?.cover_url,
    isEditing,
  ])

  const {
    showConfirm,
    warn,
    confirm: confirmDiscard,
    cancel: cancelDiscard,
  } = useUnsavedChangesWarning(hasChanges)

  // Попередження при закритті/перезавантаженні вкладки з незбереженими змінами
  useEffect(() => {
    if (!hasChanges) return undefined
    const onBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [hasChanges])

  const enterEditMode = useCallback(() => {
    if (!profileData) return
    const form = {
      username: profileData.username || '',
      display_name: profileData.display_name || '',
      bio: profileData.bio || '',
      errors: {},
    }
    initialFormRef.current = { ...form }
    setEditForm(form)
    setAvatarPreview(null)
    setAvatarFile(null)
    setAvatarRemoved(false)
    setCoverPreview(null)
    setCoverFile(null)
    setCoverRemoved(false)
    setIsEditing(true)
  }, [profileData])

  const exitEditMode = useCallback(() => {
    setIsEditing(false)
    setEditForm((f) => ({ ...f, errors: {} }))
    if (avatarUrlRef.current) {
      URL.revokeObjectURL(avatarUrlRef.current)
      avatarUrlRef.current = null
    }
    if (coverUrlRef.current) {
      URL.revokeObjectURL(coverUrlRef.current)
      coverUrlRef.current = null
    }
    setAvatarPreview(null)
    setAvatarFile(null)
    setAvatarRemoved(false)
    setCoverPreview(null)
    setCoverFile(null)
    setCoverRemoved(false)
    initialFormRef.current = null
  }, [])

  const handleCancel = useCallback(() => {
    if (!hasChanges) {
      exitEditMode()
      return
    }
    warn(exitEditMode)
  }, [hasChanges, warn, exitEditMode])

  const handleEditChange = useCallback((field, value) => {
    setEditForm((f) => ({ ...f, [field]: value, errors: { ...f.errors, [field]: undefined } }))
  }, [])

  const handleAvatarSelect = useCallback((e) => {
    const file = e.target.files?.[0]
    // Скидаємо input, щоб можна було вибрати той самий файл повторно.
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setEditForm((f) => ({
        ...f,
        errors: { ...f.errors, avatar: 'Потрібен файл зображення (JPG, PNG, WEBP, GIF)' },
      }))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setEditForm((f) => ({
        ...f,
        errors: { ...f.errors, avatar: 'Файл занадто великий (макс. 5 МБ)' },
      }))
      return
    }
    if (avatarUrlRef.current) URL.revokeObjectURL(avatarUrlRef.current)
    avatarUrlRef.current = URL.createObjectURL(file)
    setAvatarFile(file)
    setAvatarPreview(avatarUrlRef.current)
    setAvatarRemoved(false)
    setEditForm((f) => ({ ...f, errors: { ...f.errors, avatar: undefined } }))
  }, [])

  const handleAvatarRemove = useCallback(() => {
    if (avatarUrlRef.current) {
      URL.revokeObjectURL(avatarUrlRef.current)
      avatarUrlRef.current = null
    }
    setAvatarFile(null)
    setAvatarPreview(null)
    setAvatarRemoved(true)
    setEditForm((f) => ({ ...f, errors: { ...f.errors, avatar: undefined } }))
  }, [])

  // Чистимо object URL при розмонтуванні.
  useEffect(
    () => () => {
      if (avatarUrlRef.current) URL.revokeObjectURL(avatarUrlRef.current)
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current)
    },
    [],
  )

  const handleCoverSelect = useCallback((e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setEditForm((f) => ({
        ...f,
        errors: { ...f.errors, cover: 'Потрібен файл зображення (JPG, PNG, WEBP, GIF)' },
      }))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setEditForm((f) => ({
        ...f,
        errors: { ...f.errors, cover: 'Файл занадто великий (макс. 5 МБ)' },
      }))
      return
    }
    if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current)
    coverUrlRef.current = URL.createObjectURL(file)
    setCoverFile(file)
    setCoverPreview(coverUrlRef.current)
    setCoverRemoved(false)
    setEditForm((f) => ({ ...f, errors: { ...f.errors, cover: undefined } }))
  }, [])

  const handleCoverRemove = useCallback(() => {
    if (coverUrlRef.current) {
      URL.revokeObjectURL(coverUrlRef.current)
      coverUrlRef.current = null
    }
    setCoverFile(null)
    setCoverPreview(null)
    // Позначка: при збереженні видалити поточну обкладинку на сервері.
    setCoverRemoved(true)
    setEditForm((f) => ({ ...f, errors: { ...f.errors, cover: undefined } }))
  }, [])

  const saveProfile = useMutation({
    mutationFn: async () => {
      // Один PATCH одним FormData: поля + аватар + обкладинка разом, щоб не було
      // розсинхрону "поля збереглись, аватар — ні".
      const fd = new FormData()
      const initial = initialFormRef.current
      if (editForm.username !== initial.username) fd.append('username', editForm.username)
      if (editForm.display_name !== initial.display_name)
        fd.append('display_name', editForm.display_name)
      if (editForm.bio !== initial.bio) fd.append('bio', editForm.bio)
      if (avatarFile) fd.append('avatar', avatarFile)
      else if (avatarRemoved && profileData?.avatar_url) fd.append('avatar_clear', 'true')
      if (coverFile) fd.append('cover', coverFile)
      else if (coverRemoved && profileData?.cover_url) fd.append('cover_clear', 'true')
      // FormData порожнім не шлемо — нічого не змінилось.
      if ([...fd.keys()].length === 0) return { userData: null, noop: true }
      const res = await api.patch('/me/profile/', fd)
      return { userData: res.data }
    },
    onSuccess: async ({ userData, noop }) => {
      if (noop) {
        exitEditMode()
        return
      }
      if (userData) {
        const prevUsername = initialFormRef.current.username
        updateUser({
          username: userData.username,
          display_name: userData.display_name || '',
          bio: userData.bio || '',
          avatar_url: userData.avatar_url || null,
          cover_url: userData.cover_url || null,
        })
        // Після зміни username роут старіє — ведемо на новий.
        if (userData.username && userData.username !== prevUsername && !username) {
          navigate('/app/profile', { replace: true })
        } else if (userData.username && username && userData.username !== username) {
          navigate(`/app/profile/${userData.username}`, { replace: true })
        }
      }
      qc.invalidateQueries({ queryKey: queryKeys.me() })
      qc.invalidateQueries({ queryKey: queryKeys.userProfile(username) })
      exitEditMode()
      notify('Профіль оновлено')
    },
    onError: (err) => {
      if (err.response?.data) {
        const fieldErrors = {}
        const data = err.response.data
        if (data.username)
          fieldErrors.username = Array.isArray(data.username) ? data.username[0] : data.username
        if (data.display_name)
          fieldErrors.display_name = Array.isArray(data.display_name)
            ? data.display_name[0]
            : data.display_name
        if (data.bio) fieldErrors.bio = Array.isArray(data.bio) ? data.bio[0] : data.bio
        if (data.avatar)
          fieldErrors.avatar = Array.isArray(data.avatar) ? data.avatar[0] : data.avatar
        if (data.cover) fieldErrors.cover = Array.isArray(data.cover) ? data.cover[0] : data.cover
        if (data.detail) fieldErrors.general = data.detail
        setEditForm((f) => ({ ...f, errors: fieldErrors }))
      } else {
        notify('Не вдалося зберегти зміни')
      }
    },
  })

  return {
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
  }
}
